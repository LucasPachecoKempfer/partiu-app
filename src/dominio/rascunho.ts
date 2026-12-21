import { diasEntre } from "./datas";
import { diaEstaLivre, montarOcupacao, turnoJaComecou, type OcupacaoDia, type TurnoBloqueado, type ViagemNoPlano } from "./plano";
import { turnoDoHorario } from "./turnos";
import { TURNOS, type Duracao, type Gosto, type Turno } from "./tipos";

/**
 * O rascunho do assistente (prancha 10, à direita): uma proposta de programa para cada turno,
 * montada por regra a partir do catálogo. Só propõe: nada é gravado antes de "Salvar no
 * cronograma". Passo a passo em docs/plano-etapa-3.md, "O rascunho das férias".
 */

/** O que o rascunho precisa saber de um programa do catálogo ou de uma ideia genérica. */
export type ProgramaParaRascunho = {
  id: string;
  duracao: Duracao;
  turnos: readonly Turno[];
  gostos: readonly Gosto[];
  horario_tipico?: string;
};

/** Um programa num lugar do rascunho. Dia todo vem com turno null. */
export type ItemDoRascunho<Programa extends ProgramaParaRascunho> = {
  data: string;
  turno: Turno | null;
  /** O horário típico do programa, quando ele cai no turno escolhido. Sem ele, fica só o turno. */
  horario: string | null;
  programa: Programa;
};

/** De onde saem os programas, e os gostos que decidem quais vêm primeiro. */
export type FontesDoRascunho<Programa extends ProgramaParaRascunho> = {
  /** Os programas do destino, na ordem do catálogo. Vazio quando o destino é livre. */
  programas: readonly Programa[];
  /** As ideias que servem em qualquer lugar, para quando os programas do destino acabam. */
  ideias: readonly Programa[];
  gostos: readonly Gosto[];
};

export type PedidoDeRascunho<Programa extends ProgramaParaRascunho> = FontesDoRascunho<Programa> & {
  viagem: ViagemNoPlano;
  /** Os turnos que a pessoa marcou como ocupados: o rascunho não mexe neles. */
  bloqueados: readonly TurnoBloqueado[];
  /** A mesma semente monta sempre o mesmo rascunho; "Gerar de novo" troca a semente. */
  semente: number;
  /** Turno que já começou não recebe programa. */
  agora: Date;
};

/**
 * De quantos em quantos dias pode entrar um passeio de dia todo do destino, como a ida a uma
 * praia vizinha. O primeiro dia (a chegada) e o último (a volta) ficam de fora, e entre dois
 * passeios longos sobram dois dias com programas mais curtos [Suposição: ajustar com uso real].
 */
const INTERVALO_DO_DIA_TODO = 3;

/** Um dia da viagem, como a montagem precisa dele. */
type DiaDaViagem = { data: string; posicao: number; ehOUltimo: boolean; ocupacao: OcupacaoDia | undefined };

/**
 * Monta o rascunho dia por dia: em cada dia, enche os turnos livres até o teto do ritmo, com
 * um programa por turno, sem repetir programa na viagem. Quando os programas do destino
 * acabam, usa as ideias genéricas; quando acabam também, o turno fica livre.
 */
export function montarRascunho<Programa extends ProgramaParaRascunho>(
  pedido: PedidoDeRascunho<Programa>,
): ItemDoRascunho<Programa>[] {
  const sortearPosicao = criarSorteio(pedido.semente);
  const ocupacao = montarOcupacao([], pedido.bloqueados);
  const datas = diasEntre(pedido.viagem.data_inicio, pedido.viagem.data_fim);
  const usados = new Set<string>();

  const itens: ItemDoRascunho<Programa>[] = [];
  datas.forEach((data, posicao) => {
    const dia = { data, posicao, ehOUltimo: posicao === datas.length - 1, ocupacao: ocupacao.get(data) };
    for (const item of programasDoDia(pedido, dia, usados, sortearPosicao)) {
      usados.add(item.programa.id);
      itens.push(item);
    }
  });
  return itens;
}

/** Um passeio de dia todo, quando o dia permite, ou um programa em cada turno até o ritmo. */
function programasDoDia<Programa extends ProgramaParaRascunho>(
  pedido: PedidoDeRascunho<Programa>,
  dia: DiaDaViagem,
  usados: ReadonlySet<string>,
  sortearPosicao: SortearPosicao,
): ItemDoRascunho<Programa>[] {
  if (cabeUmDiaTodo(pedido, dia)) {
    // Só os passeios do destino: um "bate-volta a uma cidade vizinha" genérico no segundo dia do
    // Rio tomaria o lugar de três programas da cidade.
    const passeio = escolherPrograma({ ...pedido, ideias: [] }, ehDeDiaTodo, usados, sortearPosicao);
    if (passeio) return [{ data: dia.data, turno: null, horario: null, programa: passeio }];
  }

  const itens: ItemDoRascunho<Programa>[] = [];
  const usadosAteAqui = new Set(usados);
  for (const turno of embaralhar(turnosLivres(pedido, dia), sortearPosicao)) {
    if (itens.length === pedido.viagem.ritmo) break;
    const programa = escolherPrograma(pedido, cabeNoTurno(turno), usadosAteAqui, sortearPosicao);
    if (!programa) continue;
    usadosAteAqui.add(programa.id);
    itens.push(itemNoTurno(dia.data, turno, programa));
  }
  // O sorteio escolhe quais turnos encher; na tela, eles aparecem na ordem do dia.
  return itens.sort(porDiaETurno);
}

function cabeUmDiaTodo(pedido: PedidoDeRascunho<ProgramaParaRascunho>, dia: DiaDaViagem): boolean {
  if (dia.ehOUltimo || dia.posicao % INTERVALO_DO_DIA_TODO !== 1) return false;
  return diaEstaLivre(dia.ocupacao) && !turnoJaComecou(dia.data, "manha", pedido.agora, pedido.viagem.fuso);
}

/** Os turnos do dia sem bloqueio e que ainda não começaram. */
function turnosLivres(pedido: PedidoDeRascunho<ProgramaParaRascunho>, dia: DiaDaViagem): Turno[] {
  return TURNOS.filter(
    (turno) =>
      !dia.ocupacao?.bloqueado[turno] && !turnoJaComecou(dia.data, turno, pedido.agora, pedido.viagem.fuso),
  );
}

function ehDeDiaTodo(programa: ProgramaParaRascunho): boolean {
  return programa.duracao === "dia_todo";
}

/** O programa faz sentido neste turno? Dia todo não entra num turno só. */
function cabeNoTurno(turno: Turno) {
  return (programa: ProgramaParaRascunho) => !ehDeDiaTodo(programa) && programa.turnos.includes(turno);
}

function itemNoTurno<Programa extends ProgramaParaRascunho>(
  data: string,
  turno: Turno,
  programa: Programa,
): ItemDoRascunho<Programa> {
  return { data, turno, horario: horarioNoTurno(programa, turno), programa };
}

/**
 * O horário típico do programa, quando ele cai no turno escolhido. Um museu que abre às 10h pode
 * ir para a tarde: aí o horário de abertura não vale, e fica só o turno.
 */
export function horarioNoTurno(programa: ProgramaParaRascunho, turno: Turno | null): string | null {
  if (!turno || !programa.horario_tipico) return null;
  return turnoDoHorario(programa.horario_tipico) === turno ? programa.horario_tipico : null;
}

/**
 * Primeiro os programas do destino, depois as ideias genéricas. Entre os que servem, sorteia
 * um dos que combinam com mais gostos da viagem: quem marcou Praia vê as praias primeiro.
 */
function escolherPrograma<Programa extends ProgramaParaRascunho>(
  fontes: FontesDoRascunho<Programa>,
  serve: (programa: Programa) => boolean,
  usados: ReadonlySet<string>,
  sortearPosicao: SortearPosicao,
): Programa | null {
  for (const lista of [fontes.programas, fontes.ideias]) {
    const candidatos = lista.filter((programa) => !usados.has(programa.id) && serve(programa));
    if (candidatos.length === 0) continue;
    const preferidos = osQueMaisCombinam(candidatos, fontes.gostos);
    return preferidos[sortearPosicao(preferidos.length)];
  }
  return null;
}

function osQueMaisCombinam<Programa extends ProgramaParaRascunho>(
  candidatos: readonly Programa[],
  gostos: readonly Gosto[],
): Programa[] {
  const gostosEmComum = (programa: Programa) => programa.gostos.filter((gosto) => gostos.includes(gosto)).length;
  const maximo = Math.max(...candidatos.map(gostosEmComum));
  return candidatos.filter((programa) => gostosEmComum(programa) === maximo);
}

/** Em ordem de dia; no mesmo dia, o dia todo, depois manhã, tarde e noite. Empate mantém a ordem. */
function porDiaETurno(primeiro: ItemDoRascunho<ProgramaParaRascunho>, segundo: ItemDoRascunho<ProgramaParaRascunho>) {
  return primeiro.data.localeCompare(segundo.data) || posicaoDoTurno(primeiro.turno) - posicaoDoTurno(segundo.turno);
}

function posicaoDoTurno(turno: Turno | null): number {
  return turno ? TURNOS.indexOf(turno) : -1;
}

// ---------------------------------------------------------------------------
// O que a pessoa muda no rascunho: o x tira, o + acrescenta
// ---------------------------------------------------------------------------

/**
 * O x e o + ficam guardados à parte do rascunho montado. Assim, tirar um programa não sorteia
 * os outros de novo, e mudar as datas ou o ritmo remonta o rascunho sem esquecer o que a pessoa
 * tirou: o programa tirado não volta em outro dia nem em outro turno.
 */
export type AjustesDoRascunho<Programa extends ProgramaParaRascunho> = {
  tirados: readonly ItemDoRascunho<Programa>[];
  acrescentados: readonly ItemDoRascunho<Programa>[];
};

/** O lugar e o programa de um item: a mesma chave dá a mesma id ao item em todas as tentativas de salvar. */
export function chaveDoItem(item: ItemDoRascunho<ProgramaParaRascunho>): string {
  return `${item.data}/${item.turno ?? "dia_todo"}/${item.programa.id}`;
}

/**
 * O rascunho que a pessoa vê. O montado não recebe os ajustes: assim o x só esvazia o lugar,
 * sem sortear os outros programas de novo.
 */
export function rascunhoComAjustes<Programa extends ProgramaParaRascunho>(
  pedido: PedidoDeRascunho<Programa>,
  ajustes: AjustesDoRascunho<Programa>,
): ItemDoRascunho<Programa>[] {
  return aplicarAjustes(montarRascunho(pedido), ajustes, pedido);
}

/** O x: o item vai para os tirados, e sai dos acrescentados qualquer cópia do mesmo programa. */
export function tirarDoRascunho<Programa extends ProgramaParaRascunho>(
  ajustes: AjustesDoRascunho<Programa>,
  item: ItemDoRascunho<Programa>,
): AjustesDoRascunho<Programa> {
  return {
    tirados: [...ajustes.tirados, item],
    acrescentados: ajustes.acrescentados.filter((acrescentado) => acrescentado.programa.id !== item.programa.id),
  };
}

/**
 * O +: o programa novo entra, e sai qualquer cópia antiga dele que estava escondida (fora das
 * datas, num turno ocupado, num dia de passeio). Sem isso, a cópia antiga voltaria a valer quando
 * o esconderijo acabasse, e o programa pularia do turno onde a pessoa acabou de pô-lo.
 */
export function acrescentarAoRascunho<Programa extends ProgramaParaRascunho>(
  ajustes: AjustesDoRascunho<Programa>,
  novo: ItemDoRascunho<Programa>,
): AjustesDoRascunho<Programa> {
  const outros = ajustes.acrescentados.filter((antigo) => antigo.programa.id !== novo.programa.id);
  return { ...ajustes, acrescentados: [...outros, novo] };
}

/** O que decide se um turno ainda aceita programa acrescentado pelo +. */
type LugarNoPedido = Pick<PedidoDeRascunho<ProgramaParaRascunho>, "viagem" | "bloqueados" | "agora">;

/**
 * O rascunho como a pessoa vê: o montado mais o que ela acrescentou, sem os programas que ela
 * tirou, em lugar nenhum. Fica escondido (e volta quando o motivo passa) o acrescentado que saiu
 * das datas, que caiu num turno que virou ocupado ou que já começou, ou num dia que o rascunho
 * montado de novo deu a um passeio de dia todo: a tela não mostraria o programa, mas ele seria
 * gravado. Quando o rascunho montado de novo sorteia um programa que a pessoa acrescentou, vale
 * o lugar que ela escolheu, e o do sorteio fica vazio, como depois do x.
 */
export function aplicarAjustes<Programa extends ProgramaParaRascunho>(
  montado: readonly ItemDoRascunho<Programa>[],
  ajustes: AjustesDoRascunho<Programa>,
  pedido: LugarNoPedido,
): ItemDoRascunho<Programa>[] {
  const tirados = new Set(ajustes.tirados.map((item) => item.programa.id));
  const semOsTirados = montado.filter((item) => !tirados.has(item.programa.id));
  // Um passeio nunca é acrescentado (o + é de turno), então os dias de passeio não dependem
  // dos acrescentados.
  const diasComPasseio = new Set(semOsTirados.filter((item) => item.turno === null).map((item) => item.data));

  const acrescentados = acrescentadosQueAparecem(ajustes.acrescentados, tirados, diasComPasseio, pedido);
  const acrescentadosPelaPessoa = new Set(acrescentados.map((item) => item.programa.id));
  const mantidos = semOsTirados.filter((item) => !acrescentadosPelaPessoa.has(item.programa.id));
  return [...mantidos, ...acrescentados].sort(porDiaETurno);
}

function acrescentadosQueAparecem<Programa extends ProgramaParaRascunho>(
  acrescentados: readonly ItemDoRascunho<Programa>[],
  tirados: ReadonlySet<string>,
  diasComPasseio: ReadonlySet<string>,
  pedido: LugarNoPedido,
): ItemDoRascunho<Programa>[] {
  // acrescentarAoRascunho e tirarDoRascunho já não deixam duas cópias do mesmo programa; isto só
  // garante que nenhum programa entra duas vezes, mesmo que outro caminho venha a deixar. Vale a
  // cópia mais nova (a do fim da lista), como em acrescentarAoRascunho.
  const programasQueJaEntraram = new Set<string>();
  const daMaisNovaParaAMaisAntiga = [...acrescentados].reverse().filter((item) => {
    // Uma cópia acrescentada do programa que a pessoa tirou não volta por outro caminho.
    if (tirados.has(item.programa.id) || programasQueJaEntraram.has(item.programa.id)) return false;
    if (item.turno === null || !lugarAceitaAcrescentado({ data: item.data, turno: item.turno }, pedido)) return false;
    if (diasComPasseio.has(item.data)) return false;
    programasQueJaEntraram.add(item.programa.id);
    return true;
  });
  return daMaisNovaParaAMaisAntiga.reverse();
}

/** O turno está nas datas, não está ocupado e ainda não começou, como no rascunho montado. */
export function lugarAceitaAcrescentado(lugar: { data: string; turno: Turno }, pedido: LugarNoPedido): boolean {
  const { viagem } = pedido;
  return (
    lugar.data >= viagem.data_inicio &&
    lugar.data <= viagem.data_fim &&
    !pedido.bloqueados.some((bloqueio) => bloqueio.data === lugar.data && bloqueio.turno === lugar.turno) &&
    !turnoJaComecou(lugar.data, lugar.turno, pedido.agora, viagem.fuso)
  );
}

/**
 * O + de um turno: o primeiro programa que serve ali e que ainda não está no rascunho nem foi
 * tirado, preferindo os gostos da viagem. null quando não sobrou nenhum ou quando o turno não
 * aceita programa. Não sorteia, para o mesmo + dar sempre o mesmo programa.
 */
export function programaParaAcrescentar<Programa extends ProgramaParaRascunho>(
  lugar: { data: string; turno: Turno },
  rascunho: readonly ItemDoRascunho<Programa>[],
  ajustes: AjustesDoRascunho<Programa>,
  pedido: FontesDoRascunho<Programa> & LugarNoPedido,
): ItemDoRascunho<Programa> | null {
  if (!lugarAceitaAcrescentado(lugar, pedido)) return null;
  const programa = proximoProgramaDoTurno(lugar.turno, rascunho, ajustes, pedido);
  return programa ? itemNoTurno(lugar.data, lugar.turno, programa) : null;
}

/** Sobrou programa para o + deste turno? Não depende do dia: serve para todos de uma vez. */
export function sobraProgramaNoTurno<Programa extends ProgramaParaRascunho>(
  turno: Turno,
  rascunho: readonly ItemDoRascunho<Programa>[],
  ajustes: AjustesDoRascunho<Programa>,
  fontes: FontesDoRascunho<Programa>,
): boolean {
  return proximoProgramaDoTurno(turno, rascunho, ajustes, fontes) !== null;
}

function proximoProgramaDoTurno<Programa extends ProgramaParaRascunho>(
  turno: Turno,
  rascunho: readonly ItemDoRascunho<Programa>[],
  ajustes: AjustesDoRascunho<Programa>,
  fontes: FontesDoRascunho<Programa>,
): Programa | null {
  const usados = new Set([...rascunho, ...ajustes.tirados].map((item) => item.programa.id));
  const sempreOPrimeiro = () => 0;
  return escolherPrograma(fontes, cabeNoTurno(turno), usados, sempreOPrimeiro);
}

// ---------------------------------------------------------------------------
// Sorteio com semente
// ---------------------------------------------------------------------------

/** Devolve uma posição entre 0 e quantidade - 1. */
type SortearPosicao = (quantidade: number) => number;

/**
 * Sorteio que se repete: a mesma semente dá sempre a mesma sequência (algoritmo mulberry32).
 * O Math.random não serve, porque o rascunho mudaria a cada vez que a tela desenha e os testes
 * não teriam como conferir o resultado.
 */
export function criarSorteio(semente: number): SortearPosicao {
  let estado = semente >>> 0;
  return (quantidade) => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let mistura = Math.imul(estado ^ (estado >>> 15), estado | 1);
    mistura ^= mistura + Math.imul(mistura ^ (mistura >>> 7), mistura | 61);
    const entreZeroEUm = ((mistura ^ (mistura >>> 14)) >>> 0) / 2 ** 32;
    return Math.floor(entreZeroEUm * quantidade);
  };
}

/** Uma cópia em ordem sorteada (Fisher-Yates). */
function embaralhar<Item>(lista: readonly Item[], sortearPosicao: SortearPosicao): Item[] {
  const copia = [...lista];
  for (let posicao = copia.length - 1; posicao > 0; posicao -= 1) {
    const outra = sortearPosicao(posicao + 1);
    [copia[posicao], copia[outra]] = [copia[outra], copia[posicao]];
  }
  return copia;
}
