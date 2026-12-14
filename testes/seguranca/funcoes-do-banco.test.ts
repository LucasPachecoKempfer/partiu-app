/**
 * Regras de segurança de toda função do banco, conferidas direto nas migrações (supabase/migrations/):
 * - nenhuma monta SQL com texto (EXECUTE), que é o que abriria espaço para injeção de SQL;
 * - todas fixam o search_path vazio, para ninguém pôr outra tabela com o mesmo nome no caminho;
 * - security definer (roda como a dona do banco, por cima da RLS) só nas que precisam, cada uma com o motivo.
 *
 * Não precisa do Supabase: lê os arquivos .sql. Uma migração nova que quebre uma regra falha aqui.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PASTA_DAS_MIGRACOES = join(process.cwd(), "supabase", "migrations");

/** As que rodam como a dona do banco, e por quê. Função nova nesta lista pede uma conversa com o Lucas antes. */
const PODEM_PASSAR_POR_CIMA_DA_RLS: Record<string, string> = {
  "public.criar_perfil": "gatilho do Supabase Auth: cria o perfil de quem acabou de criar a conta",
  "public.eh_dono_da_viagem": "as políticas de atividade e turno ocupado consultam a viagem através dela",
  // Decidido pelo Lucas em 13/12/2026: o Supabase não deixa apagar o próprio usuário pela API, e a
  // chave secreta não vai para o app. Apaga só auth.uid() e não recebe argumento (apagar-a-conta.test.ts).
  "public.apagar_minha_conta": "apagar a conta (LGPD): apaga do Supabase Auth só a pessoa da sessão",
};

type FuncaoDoBanco = { nome: string; atributos: string; corpo: string };

/** Cada "create function" das migrações: o nome, o que vem antes do corpo (atributos) e o corpo entre $$. */
function funcoesDasMigracoes(): FuncaoDoBanco[] {
  const arquivos = readdirSync(PASTA_DAS_MIGRACOES).filter((arquivo) => arquivo.endsWith(".sql"));
  return arquivos.flatMap((arquivo) => {
    const semComentarios = readFileSync(join(PASTA_DAS_MIGRACOES, arquivo), "utf8").replace(/--.*$/gm, "");
    const declaracoes = semComentarios.matchAll(
      /create\s+(?:or\s+replace\s+)?function\s+([\w.]+)\s*\(([\s\S]*?)\$\$([\s\S]*?)\$\$/gi,
    );
    return [...declaracoes].map(([, nome, atributos, corpo]) => ({ nome, atributos, corpo }));
  });
}

function nomes(funcoes: FuncaoDoBanco[]): string[] {
  return funcoes.map((funcao) => funcao.nome).sort();
}

describe("funções do banco", () => {
  const funcoes = funcoesDasMigracoes();

  it("acha as funções nas migrações", () => {
    expect(nomes(funcoes)).toEqual(expect.arrayContaining(["public.salvar_viagem", "interno.gravar_atividade"]));
  });

  it("nenhuma monta SQL com texto (EXECUTE)", () => {
    expect(nomes(funcoes.filter((funcao) => /\bexecute\b/i.test(funcao.corpo)))).toEqual([]);
  });

  it("todas fixam o search_path vazio", () => {
    expect(nomes(funcoes.filter((funcao) => !/set\s+search_path\s*=\s*''/i.test(funcao.atributos)))).toEqual([]);
  });

  it("security definer só nas que precisam passar por cima da RLS", () => {
    const comoDonaDoBanco = funcoes.filter((funcao) => /security\s+definer/i.test(funcao.atributos));
    expect(nomes(comoDonaDoBanco)).toEqual(Object.keys(PODEM_PASSAR_POR_CIMA_DA_RLS).sort());
  });
});
