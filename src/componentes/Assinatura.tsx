/** Quem fez o Partiu. O mesmo nome vai nos metadados do site (src/app/layout.tsx). */
export const AUTOR = { nome: "Lucas Pacheco Kempfer", endereco: "https://github.com/LucasPachecoKempfer" };

/**
 * A assinatura no pé das páginas: uma linha discreta, no espaço da margem de baixo, para o
 * Início e o Cronograma continuarem cabendo na altura da janela. Fica no canto direito, como a
 * assinatura de um quadro, para ninguém confundir com um link do próprio planejador (decisão do
 * Lucas). `sobreFoto` é a versão clara, para as telas de conta, que ficam sobre a foto da praia.
 */
export function Assinatura({ sobreFoto = false, className = "" }: { sobreFoto?: boolean; className?: string }) {
  const cores = sobreFoto ? "text-branco/85 [&_a]:text-branco" : "text-texto-suave [&_a]:text-mar";
  return (
    <footer className={`text-right text-menor leading-5 ${cores} ${className}`}>
      Feito por{" "}
      <a href={AUTOR.endereco} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
        {AUTOR.nome}
      </a>
    </footer>
  );
}
