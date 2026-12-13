import "server-only";
import { NextResponse } from "next/server";
import type { ErroDoGoogle } from "@/esquemas/conta";
import { ambiente } from "./ambiente";

/**
 * Entrar com Google, pelo provedor do Supabase Auth com PKCE:
 * 1. /entrar/google pede ao Supabase o endereço do Google e grava o verificador do PKCE num cookie.
 * 2. O Google devolve a pessoa ao Supabase, que a devolve a /entrar/google/volta com um código.
 * 3. A volta troca o código pela sessão. Sem o verificador deste navegador a troca falha, então
 *    um código roubado ou plantado por outro site não abre sessão (CSRF de login).
 * O Supabase só aceita voltar para endereços da lista em supabase/config.jsonc (additional_redirect_urls).
 */
export function enderecoDaVolta(): string {
  return new URL("/entrar/google/volta", ambiente().SITE_URL).toString();
}

export function irPara(caminho: string): NextResponse {
  return NextResponse.redirect(new URL(caminho, ambiente().SITE_URL));
}

/** Volta para Entrar com o aviso do que deu errado. */
export function voltarParaEntrar(erro: ErroDoGoogle): NextResponse {
  return irPara(`/entrar?erro=${erro}`);
}
