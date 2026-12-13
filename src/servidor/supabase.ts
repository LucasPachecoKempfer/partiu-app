import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { ambiente } from "./ambiente";
import { OPCOES_DOS_COOKIES_DA_SESSAO } from "./cookies-da-sessao";

/**
 * Cliente do Supabase com a sessão da pessoa (chave publicável + cookie de sessão).
 * Toda consulta passa pela Row Level Security como esse usuário; nada aqui usa a chave secreta.
 * O cliente monta consultas parametrizadas: nunca concatene texto do usuário em SQL.
 * Crie um cliente novo a cada pedido.
 */
export async function clienteSupabase() {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = ambiente();
  const loja = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: OPCOES_DOS_COOKIES_DA_SESSAO,
    cookies: {
      getAll: () => loja.getAll(),
      setAll(lista) {
        try {
          lista.forEach(({ name, value, options }) => loja.set(name, value, options));
        } catch {
          // Em Server Components não dá para gravar cookie; o proxy renova a sessão.
        }
      },
    },
  });
}
