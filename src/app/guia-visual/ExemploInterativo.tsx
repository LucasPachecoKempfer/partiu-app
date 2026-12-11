"use client";

import { useCallback, useState } from "react";
import { AvisoDesfazer } from "@/componentes/AvisoDesfazer";
import { Botao } from "@/componentes/Botao";
import { Gaveta } from "@/componentes/Gaveta";

export function ExemploInterativo() {
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const [aviso, setAviso] = useState(false);
  const esconderAviso = useCallback(() => setAviso(false), []);

  return (
    <div className="flex gap-3">
      <Botao variante="secundario" onClick={() => setGavetaAberta(true)}>
        Abrir gaveta
      </Botao>
      <Botao variante="secundario" onClick={() => setAviso(true)}>
        Mostrar aviso
      </Botao>

      <Gaveta aberta={gavetaAberta} aoFechar={() => setGavetaAberta(false)} titulo="Nova atividade">
        <p className="text-texto-suave">O formulário de verdade abre no Cronograma, no botão Nova atividade.</p>
      </Gaveta>

      {aviso && <AvisoDesfazer mensagem="Atividade adicionada." aoDesfazer={esconderAviso} aoSumir={esconderAviso} />}
    </div>
  );
}
