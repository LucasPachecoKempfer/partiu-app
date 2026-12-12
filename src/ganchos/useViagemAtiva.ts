"use client";

import { useEffect, useState } from "react";
import { repositorio } from "@/repositorio";
import { motivoDoErro, type MotivoDoErroAoAbrir } from "@/repositorio/erros";
import type { TurnoBloqueado, Viagem } from "@/repositorio/tipos";

export type ViagemCarregada = { viagem: Viagem | null; bloqueados: TurnoBloqueado[] };

export type EstadoDaViagem =
  | { situacao: "carregando" }
  | { situacao: "erro"; motivo: MotivoDoErroAoAbrir }
  | ({ situacao: "pronta" } & ViagemCarregada);

/** A viagem ativa e os turnos bloqueados dela, lidos do repositório quando a tela abre. */
export function useViagemAtiva(): EstadoDaViagem {
  const [estado, setEstado] = useState<EstadoDaViagem>({ situacao: "carregando" });

  useEffect(() => {
    let telaFechou = false;
    carregarViagemAtiva()
      .then((carregada) => {
        if (!telaFechou) setEstado({ situacao: "pronta", ...carregada });
      })
      .catch((erro) => {
        console.error("Não deu para abrir o plano salvo", erro);
        if (!telaFechou) setEstado({ situacao: "erro", motivo: motivoDoErro(erro) });
      });
    return () => {
      telaFechou = true;
    };
  }, []);

  return estado;
}

async function carregarViagemAtiva(): Promise<ViagemCarregada> {
  const repositorioAtual = repositorio();
  const viagem = await repositorioAtual.viagemAtiva();
  const bloqueados = viagem ? await repositorioAtual.listarBloqueados(viagem.id) : [];
  return { viagem, bloqueados };
}
