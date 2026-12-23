import { BolinhasDosTurnos } from "./BolinhasDosTurnos";

/**
 * O aviso enquanto o plano abre (no Início, no Cronograma e em Configurar férias): três bolinhas,
 * uma por turno, que acendem em sequência, e o texto embaixo. Com conta o plano vem do servidor
 * e pode demorar; no navegador costuma abrir na hora, então o aviso só aparece depois de 300 ms
 * (globals.css), para não piscar à toa. Quem prefere menos movimento vê as bolinhas paradas.
 */
export function Carregando({ texto = "Abrindo o seu plano…" }: { texto?: string }) {
  return (
    // Mais ou menos no meio da tela, com ou sem a página esticada até o fim da janela.
    <div role="status" className="grid min-h-[60vh] flex-1 animate-surgir-depois place-items-center">
      <div className="flex flex-col items-center gap-5">
        <BolinhasDosTurnos tamanho="grande" />
        <p className="text-corpo-grande text-texto-suave">{texto}</p>
      </div>
    </div>
  );
}
