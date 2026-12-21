import type { MotivoDeNaoEntender } from "@/dominio/conversa";
import type { FiltroDoPedido } from "@/dominio/pedido-livre";
import type { PedidoLivreEntendido } from "@/servidor/acoes/assistente";
import type { MotivoDaRecusa, Resultado } from "@/servidor/acoes/protegida";

/**
 * O que a conversa faz com a resposta da ação entenderPedidoLivre: o filtro, ou por que não deu.
 * A sessão que acabou chama `aoPerderASessao` (no app, leva para Entrar, como o resto do plano com
 * conta). Um erro no servidor vira "fora do ar", e não "não entendi": a frase pode estar certa, e
 * reescrevê-la não adiantaria. Nos outros casos, a pessoa vê os botões, que sempre funcionam.
 */
export function filtroOuMotivo(
  resultado: Resultado<PedidoLivreEntendido>,
  aoPerderASessao: () => void,
): FiltroDoPedido | MotivoDeNaoEntender {
  if (!resultado.ok) return motivoDaRecusa(resultado.motivo, aoPerderASessao);
  const { dados } = resultado;
  switch (dados.tipo) {
    case "entendido":
      return dados.filtro;
    case "nao_entendi":
      return "nao_entendi";
    case "cota_esgotada":
      return "cota_do_site";
    case "fora_do_ar":
      return "fora_do_ar";
  }
}

/**
 * Manda a frase para a ação do servidor (`chamada`) e lê o resultado com `filtroOuMotivo`. Uma
 * chamada que nem chega ao servidor (sem internet, ou uma versão nova do site no ar) também vira
 * "fora do ar", em vez de deixar a conversa esperando para sempre.
 */
export async function perguntarPeloServidor(
  frase: string,
  chamada: (entrada: { frase: string }) => Promise<Resultado<PedidoLivreEntendido>>,
  aoPerderASessao: () => void,
): Promise<FiltroDoPedido | MotivoDeNaoEntender> {
  let resultado: Resultado<PedidoLivreEntendido>;
  try {
    resultado = await chamada({ frase });
  } catch (erro) {
    console.error("O pedido escrito não chegou ao servidor", erro);
    return "fora_do_ar";
  }
  return filtroOuMotivo(resultado, aoPerderASessao);
}

function motivoDaRecusa(motivo: MotivoDaRecusa | undefined, aoPerderASessao: () => void): MotivoDeNaoEntender {
  if (motivo === "limite") return "limite_da_pessoa";
  if (motivo === "sem_sessao") {
    aoPerderASessao();
    return "sessao_acabou";
  }
  return "fora_do_ar";
}
