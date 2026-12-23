import type { AvisoDeEntrar } from "@/esquemas/conta";
import type { Resultado } from "@/servidor/acoes/protegida";
import { entrarComAviso } from "@/servidor/escolha-de-entrada";
import { ErroAoAbrir, SessaoAcabou } from "../erros";
import type { Repositorio } from "../tipos";
import type { AcoesDoPlano } from "./acoes-do-plano";

/**
 * Modo com conta: o plano fica no Supabase, e cada chamada é uma ação de servidor
 * (src/servidor/acoes/plano.ts), que confere origem, sessão, limite de pedidos, dados e posse
 * antes de tocar no banco. O navegador nunca fala direto com o Supabase.
 *
 * `acoes` é ACOES_DO_PLANO (./acoes-do-plano.ts) no app; os testes passam ações de mentira.
 * `antesDeLer` roda antes de cada leitura: no app, leva para a conta o plano sem conta que ainda
 * estiver no navegador (src/repositorio/migracao/antes-de-ler.ts), para a tela já abrir com ele.
 * `aoPerderASessao` roda quando o servidor diz que a sessão acabou: no app, vai para Entrar com um
 * aviso. Tentar de novo não adiantaria, e a página precisa abrir de novo, já sem a conta. Numa
 * leitura, o aviso é "Sua sessão terminou"; numa gravação, diz que a última mudança não foi salva.
 * Nas gravações, o erro que segue é SessaoAcabou, e quem chamou pode trocar o aviso por um mais
 * preciso chamando irParaEntrar logo depois (tela Férias).
 */
export function criarRepositorioRemoto(
  acoes: AcoesDoPlano,
  antesDeLer: () => Promise<void> = async () => {},
  aoPerderASessao: (aviso: AvisoDeEntrar) => void = irParaEntrar,
): Repositorio {
  /** Sem sessão, leva para Entrar; o erro segue para quem chamou, que não continua como se tivesse dado certo. */
  function conferirASessao(resultado: Resultado<unknown>, aviso: AvisoDeEntrar) {
    if (!resultado.ok && resultado.motivo === "sem_sessao") aoPerderASessao(aviso);
  }

  /**
   * Uma gravação recusada vira um erro com a mensagem curta do servidor; as telas mostram o aviso
   * delas. Sem sessão, o erro é SessaoAcabou: nada foi gravado. `aviso` é o que Entrar mostra nesse
   * caso: por padrão, que a mudança não entrou.
   */
  async function gravar<Dados>(
    chamada: Promise<Resultado<Dados>>,
    aviso: AvisoDeEntrar = "mudanca-nao-entrou",
  ): Promise<Dados> {
    const resultado = await chamada;
    conferirASessao(resultado, aviso);
    if (resultado.ok) return resultado.dados;
    if (resultado.motivo === "sem_sessao") throw new SessaoAcabou(resultado.erro);
    throw new Error(resultado.erro);
  }

  /**
   * Uma leitura que não deu certo vira ErroAoAbrir("servidor"), e a tela de erro explica e oferece
   * recarregar. Vale também quando a chamada nem chega ao servidor (sem internet).
   */
  async function ler<Dados>(chamada: () => Promise<Resultado<Dados>>): Promise<Dados> {
    await antesDeLer();
    let resultado: Resultado<Dados>;
    try {
      resultado = await chamada();
    } catch (erro) {
      throw new ErroAoAbrir("servidor", "O servidor não respondeu.", { cause: erro });
    }
    conferirASessao(resultado, "sessao-acabou");
    if (!resultado.ok) throw new ErroAoAbrir("servidor", resultado.erro);
    return resultado.dados;
  }

  return {
    viagemAtiva: () => ler(() => acoes.lerViagemAtiva()),
    planoAtivo: () => ler(() => acoes.lerPlanoAtivo()),
    viagemAtivaComBloqueados: () => ler(() => acoes.lerViagemAtivaComBloqueados()),
    listarViagens: () => ler(() => acoes.lerViagens()),
    listarAtividades: (viagemId) => ler(() => acoes.lerAtividades(viagemId)),
    listarBloqueados: (viagemId) => ler(() => acoes.lerBloqueados(viagemId)),

    salvarViagem: (viagem, bloqueios) => gravar(acoes.salvarViagem({ viagem, bloqueios })),
    ativarViagem: (id) => gravar(acoes.ativarViagem(id)),
    async salvarAtividade(atividade) {
      const [salva] = await gravar(acoes.salvarAtividades([atividade]));
      return salva;
    },
    salvarAtividades: (atividades) => gravar(acoes.salvarAtividades(atividades)),
    apagarAtividades: (ids) => gravar(acoes.apagarAtividades(ids)),
    desfazerApagar: (ids) => gravar(acoes.desfazerApagar(ids)),
    // Grava sozinho, às 4h, sem ninguém ter tocado em nada: nenhuma mudança da pessoa se perdeu.
    marcarComoFicouParaTras: (ids) => gravar(acoes.marcarFicouParaTras(ids), "sessao-acabou"),
    bloquearTurno: (bloqueio) => gravar(acoes.bloquearTurno(bloqueio)),
    desbloquearTurno: (id) => gravar(acoes.desbloquearTurno(id)),
  };
}

/**
 * Vai para Entrar com um aviso (por padrão, "Sua sessão terminou"). Uma página nova, e não uma
 * navegação do Next: o layout precisa ler de novo que não há sessão. Chamada duas vezes seguidas,
 * vale a segunda (a tela Férias usa isso para trocar o aviso).
 */
export function irParaEntrar(aviso: AvisoDeEntrar = "sessao-acabou") {
  window.location.assign(entrarComAviso(aviso));
}
