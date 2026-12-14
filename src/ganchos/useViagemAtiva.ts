"use client";

import { useEffect, useState } from "react";
import { motivoDoErro, type MotivoDoErroAoAbrir } from "@/repositorio/erros";
import { useRepositorio } from "@/repositorio/ProvedorDoRepositorio";
import type { Repositorio, TurnoBloqueado, Viagem } from "@/repositorio/tipos";

export type ViagemCarregada = { viagem: Viagem | null; bloqueados: TurnoBloqueado[] };

export type EstadoDaViagem =
  | { situacao: "carregando" }
  | { situacao: "erro"; motivo: MotivoDoErroAoAbrir }
  | ({ situacao: "pronta" } & ViagemCarregada);

/** A viagem ativa e os turnos bloqueados dela, lidos do repositório quando a tela abre. */
export function useViagemAtiva(): EstadoDaViagem {
  const repositorioAtual = useRepositorio();
  const [estado, setEstado] = useState<EstadoDaViagem>({ situacao: "carregando" });

  useEffect(() => {
    let telaFechou = false;
    carregarViagemAtiva(repositorioAtual)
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
  }, [repositorioAtual]);

  return estado;
}

/** Uma leitura só, sem as atividades, que a tela Férias não usa: com conta, é uma chamada ao servidor. */
async function carregarViagemAtiva(repositorioAtual: Repositorio): Promise<ViagemCarregada> {
  const lida = await repositorioAtual.viagemAtivaComBloqueados();
  return { viagem: lida?.viagem ?? null, bloqueados: lida?.bloqueados ?? [] };
}
