"use client";

import { useEffect, useState } from "react";

const UM_MINUTO = 60 * 1000;

/**
 * A hora de agora, atualizada na virada de cada minuto. Com a página aberta, o selo "Agora"
 * passa da Manhã para a Tarde sozinho, e à meia-noite "hoje" vira o dia seguinte.
 */
export function useAgora(): Date {
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    // Espera o próximo minuto cheio e daí em diante atualiza a cada minuto: sem isso,
    // aberta às 12:59:50 a página só veria a Tarde às 13:00:50.
    let relogio: ReturnType<typeof setInterval> | undefined;
    const ateOProximoMinuto = UM_MINUTO - (Date.now() % UM_MINUTO);
    const primeiraVirada = setTimeout(() => {
      setAgora(new Date());
      relogio = setInterval(() => setAgora(new Date()), UM_MINUTO);
    }, ateOProximoMinuto);

    return () => {
      clearTimeout(primeiraVirada);
      clearInterval(relogio);
    };
  }, []);

  return agora;
}
