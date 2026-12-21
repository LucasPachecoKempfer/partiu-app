import { describe, expect, it } from "vitest";
import { IDEIAS_GENERICAS } from "@/catalogo";
import { SALVADOR } from "@/catalogo/destinos/salvador";
import {
  atividadesDoRascunho,
  contagemDoRascunho,
  diasNaTela,
  type ItemNaTela,
} from "@/app/ferias/rascunho-do-assistente";
import { atividadeEntrada } from "@/esquemas/atividade";

const VIAGEM_ID = "3f1c2a7e-5b8d-4c9a-9e21-6d4f8b0a1c3e";
const [PELOURINHO, IGREJA] = SALVADOR.programas;
const IDEIA = IDEIAS_GENERICAS[0];

function item(campos: Partial<ItemNaTela> & Pick<ItemNaTela, "programa">): ItemNaTela {
  return { data: "2026-12-19", turno: "manha", horario: null, ...campos };
}

let proximaId = 0;
function idSempreNova() {
  proximaId += 1;
  return `00000000-0000-4000-8000-${String(proximaId).padStart(12, "0")}`;
}

describe("atividadesDoRascunho", () => {
  it("leva o programa inteiro para a atividade, com a origem e o id do programa", () => {
    const [atividade] = atividadesDoRascunho([item({ programa: PELOURINHO, horario: "09:00" })], VIAGEM_ID, idSempreNova);

    expect(atividade).toMatchObject({
      viagem_id: VIAGEM_ID,
      titulo: PELOURINHO.titulo,
      data: "2026-12-19",
      turno: "manha",
      horario: "09:00",
      duracao: PELOURINHO.duracao,
      local: PELOURINHO.local,
      nota: PELOURINHO.dica,
      categoria: PELOURINHO.categoria,
      ao_ar_livre: PELOURINHO.ao_ar_livre,
      preco: "De graça",
      estado: "planejada",
      origem: "rascunho",
      sugestao_id: PELOURINHO.id,
    });
  });

  it("passa no esquema que o servidor e o navegador conferem antes de gravar", () => {
    const itens = [item({ programa: PELOURINHO }), item({ programa: IDEIA, turno: "tarde" })];
    for (const atividade of atividadesDoRascunho(itens, VIAGEM_ID, idSempreNova)) {
      expect(() => atividadeEntrada.parse(atividade)).not.toThrow();
    }
  });

  it("ideia genérica não tem lugar", () => {
    const [atividade] = atividadesDoRascunho([item({ programa: IDEIA })], VIAGEM_ID, idSempreNova);
    expect(atividade.local).toBeNull();
  });

  it("dois programas no mesmo turno entram na ordem do rascunho", () => {
    const itens = [item({ programa: PELOURINHO }), item({ programa: IGREJA }), item({ programa: IDEIA, turno: "tarde" })];
    const ordens = atividadesDoRascunho(itens, VIAGEM_ID, idSempreNova).map((atividade) => atividade.ordem);
    expect(ordens).toEqual([0, 1, 0]);
  });

  it("usa a id que quem chama guardou para cada item, para tentar de novo sem duplicar", () => {
    const idFixa = "11111111-1111-4111-8111-111111111111";
    const [atividade] = atividadesDoRascunho([item({ programa: PELOURINHO })], VIAGEM_ID, () => idFixa);
    expect(atividade.id).toBe(idFixa);
  });
});

describe("diasNaTela", () => {
  const periodo = { inicio: "2026-12-19", fim: "2026-12-21" };
  const antesDaViagem = { agora: new Date("2026-12-10T15:00:00Z"), fuso: "America/Sao_Paulo" };

  it("mostra todos os dias e os três turnos, até os que ficaram vazios", () => {
    const dias = diasNaTela([item({ programa: PELOURINHO })], periodo, [], antesDaViagem);
    expect(dias.map((dia) => dia.data)).toEqual(["2026-12-19", "2026-12-20", "2026-12-21"]);
    expect(dias[1].turnos.map((turno) => turno.itens.length)).toEqual([0, 0, 0]);
    expect(dias[0].turnos[0].itens).toHaveLength(1);
  });

  it("dia com passeio de dia todo não mostra os turnos", () => {
    const passeio = SALVADOR.programas.find((programa) => programa.duracao === "dia_todo")!;
    const [dia] = diasNaTela([item({ programa: passeio, turno: null })], periodo, [], antesDaViagem);
    expect(dia.diaTodo?.programa).toBe(passeio);
    expect(dia.turnos).toEqual([]);
  });

  it("marca o turno ocupado", () => {
    const [dia] = diasNaTela([], periodo, [{ data: "2026-12-19", turno: "noite" }], antesDaViagem);
    expect(dia.turnos.map((turno) => turno.ocupado)).toEqual([false, false, true]);
  });

  it("marca os turnos que já começaram, no fuso da viagem", () => {
    const duasDaTardeDoPrimeiroDia = { ...antesDaViagem, agora: new Date("2026-12-19T17:00:00Z") };
    const [primeiro, segundo] = diasNaTela([], periodo, [], duasDaTardeDoPrimeiroDia);
    expect(primeiro.turnos.map((turno) => turno.jaComecou)).toEqual([true, true, false]);
    expect(segundo.turnos.map((turno) => turno.jaComecou)).toEqual([false, false, false]);
  });
});

describe("contagemDoRascunho", () => {
  it("escreve dias e atividades no singular e no plural", () => {
    expect(contagemDoRascunho(16, 41)).toBe("16 dias, 41 atividades");
    expect(contagemDoRascunho(1, 1)).toBe("1 dia, 1 atividade");
  });
});
