import type { MotivoDeNaoEntender } from "@/dominio/conversa";
import type { FiltroDoPedido } from "@/dominio/pedido-livre";
import type { PedidoLivreEntendido } from "@/servidor/acoes/assistente";
import type { Resultado } from "@/servidor/acoes/protegida";

/**
 * O que a conversa faz com a resposta da ação entenderPedidoLivre: o filtro, ou por que não deu.
 * Sem sessão ou com erro no servidor, a resposta é a mesma de um pedido não entendido: a pessoa
 * vê os botões, que sempre funcionam. Quem cuida da sessão que acabou é o resto da tela.
 */
export function filtroOuMotivo(resultado: Resultado<PedidoLivreEntendido>): FiltroDoPedido | MotivoDeNaoEntender {
  if (!resultado.ok) return resultado.motivo === "limite" ? "limite_da_pessoa" : "nao_entendi";
  const { dados } = resultado;
  if (dados.tipo === "entendido") return dados.filtro;
  return dados.tipo === "cota_esgotada" ? "cota_do_site" : "nao_entendi";
}
