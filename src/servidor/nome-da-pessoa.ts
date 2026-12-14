/**
 * O nome da pessoa: o que ela escreveu em Criar conta ("nome"), senão o que o Google manda
 * ("full_name" ou "name"). Sem regra de servidor, para dar para testar.
 */
const CAMPOS_COM_NOME = ["nome", "full_name", "name"];

/** O nome do cadastro ou do Google, ou null quando não há nenhum (a navbar mostra o e-mail). */
export function nomeDaPessoa(metadados: Record<string, unknown> | undefined): string | null {
  for (const campo of CAMPOS_COM_NOME) {
    const valor = metadados?.[campo];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
  }
  return null;
}

/** "Beatriz Souza" vira "Beatriz", para a saudação do Início ("Boa tarde, Bia", na prancha 03). */
export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0];
}
