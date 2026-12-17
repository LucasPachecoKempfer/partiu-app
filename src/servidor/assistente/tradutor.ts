import "server-only";
import { chaveDaIa } from "../ambiente";
import { descreverErro } from "../seguranca/descrever-erro";

/**
 * O único arquivo que fala com a IA dos pedidos livres: o plano grátis do Groq, numa conta sem
 * cartão cadastrado, então não tem como cobrar (decisão do Lucas, 15/12/2026). Se o Groq mudar o
 * plano grátis, troca-se o serviço aqui sem mexer no resto (docs/plano-etapa-3.md).
 *
 * Vai só a frase da pessoa, as instruções e o esquema da resposta, com os valores aceitos. A
 * resposta volta crua: quem chama confere tudo com o esquema Zod antes de usar.
 */
const ENDERECO = "https://api.groq.com/openai/v1/chat/completions";
/** Um modelo do plano grátis que aceita o esquema estrito (structured outputs com strict: true). */
const MODELO = "openai/gpt-oss-20b";
/** A pessoa está esperando a resposta na conversa: passou disso, o assistente oferece os botões. */
const ESPERA_MAXIMA_MS = 8000;
/** O modelo pensa antes de responder, e o pensamento conta nos tokens: folga para ele e para o JSON. */
const TOKENS_DA_RESPOSTA = 1500;

export type Traducao =
  | { tipo: "resposta"; json: unknown }
  /** O Groq respondeu 429: acabou a cota grátis do minuto ou do dia. */
  | { tipo: "cota_esgotada" }
  | { tipo: "falhou" };

export async function traduzirPedido(
  frase: string,
  instrucoes: string,
  esquemaDaResposta: Record<string, unknown>,
): Promise<Traducao> {
  const chave = chaveDaIa();
  if (!chave) return { tipo: "falhou" };
  try {
    const resposta = await fetch(ENDERECO, {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify(corpoDoPedido(frase, instrucoes, esquemaDaResposta)),
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      cache: "no-store",
    });
    if (resposta.status === 429) return { tipo: "cota_esgotada" };
    if (!resposta.ok) {
      // Só o código: o corpo do erro pode repetir a frase da pessoa.
      console.error("IA dos pedidos livres respondeu com erro.", resposta.status);
      return { tipo: "falhou" };
    }
    return lerResposta(await resposta.json());
  } catch (erro) {
    console.error("IA dos pedidos livres fora do ar ou demorou demais.", descreverErro(erro));
    return { tipo: "falhou" };
  }
}

function corpoDoPedido(frase: string, instrucoes: string, esquemaDaResposta: Record<string, unknown>) {
  return {
    model: MODELO,
    messages: [
      { role: "system", content: instrucoes },
      { role: "user", content: frase },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "filtro_do_pedido", strict: true, schema: esquemaDaResposta },
    },
    reasoning_effort: "low",
    temperature: 0,
    max_completion_tokens: TOKENS_DA_RESPOSTA,
  };
}

/** O JSON que o modelo escreveu, no formato de chat da API (compatível com o da OpenAI). */
function lerResposta(corpo: unknown): Traducao {
  const conteudo = (corpo as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
  if (typeof conteudo !== "string") {
    console.error("IA dos pedidos livres respondeu sem conteúdo.");
    return { tipo: "falhou" };
  }
  try {
    return { tipo: "resposta", json: JSON.parse(conteudo) };
  } catch {
    console.error("IA dos pedidos livres respondeu algo que não é JSON.");
    return { tipo: "falhou" };
  }
}
