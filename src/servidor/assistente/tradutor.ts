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
  /**
   * Não deu para falar com o Groq: não respondeu a tempo, teve um erro do lado dele (5xx) ou
   * recusou o nosso acesso (a chave ou o modelo). Reescrever a frase não adiantaria.
   */
  | { tipo: "fora_do_ar" }
  /**
   * O Groq recusou esta frase (não fechou o esquema) ou respondeu sem um JSON que dê para ler, ou
   * falta a chave no servidor.
   */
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
    if (!resposta.ok) return respostaComErro(resposta.status);
    return lerResposta(await corpoComoJson(resposta));
  } catch (erro) {
    console.error("IA dos pedidos livres fora do ar ou demorou demais.", descreverErro(erro));
    return { tipo: "fora_do_ar" };
  }
}

/**
 * Um corpo que nem é JSON é resposta ruim, e vai para lerResposta como vazio. O tempo esgotado ou a
 * conexão que cai no meio da leitura seguem como erro, para o catch de fora: é "fora do ar".
 */
async function corpoComoJson(resposta: Response): Promise<unknown> {
  try {
    return await resposta.json();
  } catch (erro) {
    if (erro instanceof SyntaxError) return null;
    throw erro;
  }
}

/** Os códigos com que o Groq recusa a frase em si (por exemplo, quando não consegue fechar o esquema). */
const RECUSAS_DA_FRASE = new Set([400, 413, 422]);
/** 401 e 403 são a chave; 404, o modelo. Quem cuida do site precisa ver. */
const RECUSAS_DO_ACESSO = new Set([401, 403, 404]);

/** Só o código vai para o log: o corpo do erro pode repetir a frase da pessoa. */
function respostaComErro(status: number): Traducao {
  if (status >= 500) {
    console.error("IA dos pedidos livres com erro do lado do Groq.", status);
    return { tipo: "fora_do_ar" };
  }
  if (RECUSAS_DA_FRASE.has(status)) {
    console.error("IA dos pedidos livres recusou a frase.", status);
    return { tipo: "falhou" };
  }
  if (RECUSAS_DO_ACESSO.has(status)) {
    console.error("IA dos pedidos livres recusou o acesso: confira a chave e o modelo.", status);
  } else {
    console.error("IA dos pedidos livres respondeu com erro.", status);
  }
  return { tipo: "fora_do_ar" };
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
