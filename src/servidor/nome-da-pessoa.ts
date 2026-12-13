/**
 * O nome que a navbar mostra: o que a pessoa escreveu em Criar conta ("nome"), senão o que o
 * Google manda ("full_name" ou "name"), senão o e-mail. Sem regra de servidor, para dar para testar.
 */
const CAMPOS_COM_NOME = ["nome", "full_name", "name"];

export function nomeParaMostrar(metadados: Record<string, unknown> | undefined, email: string): string {
  for (const campo of CAMPOS_COM_NOME) {
    const valor = metadados?.[campo];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
  }
  return email;
}
