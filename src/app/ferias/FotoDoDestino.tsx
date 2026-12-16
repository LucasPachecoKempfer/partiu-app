import Image from "next/image";
import Link from "next/link";
import type { ResumoDoDestino } from "@/catalogo";
import { FOTO_DO_TIPO } from "@/componentes/fotos-dos-destinos";

/**
 * O destino do catálogo no alto de Configurar férias (prancha 10): a foto do tipo, o nome e a frase.
 * Cresce com o texto (botão Aa) em vez de cortar o nome. Trocar de destino é na tela Destinos.
 */
export function FotoDoDestino({ destino }: { destino: ResumoDoDestino }) {
  return (
    <div className="relative flex min-h-[136px] flex-col justify-end overflow-hidden rounded-painel px-6 pb-5 pt-14">
      {/* Largura da coluna do formulário no desktop (560 px) e a página toda abaixo disso. */}
      <Image
        src={FOTO_DO_TIPO[destino.tipo]}
        alt=""
        fill
        sizes="(min-width: 1024px) 560px, 100vw"
        placeholder="blur"
        className="object-cover"
      />
      {/* Véu escuro à esquerda, onde fica o texto, para o branco ler bem sobre qualquer foto. */}
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-texto/75 via-texto/35 to-transparent" />
      <h1 className="relative text-titulo-pagina text-branco">{destino.nome}</h1>
      <p className="relative text-corpo text-branco/90">{destino.frase}</p>
      <Link
        href="/destinos"
        className="absolute right-4 top-4 rounded-full bg-cartao/90 px-3.5 py-1.5 text-menor font-semibold text-texto hover:bg-branco"
      >
        Trocar destino
      </Link>
    </div>
  );
}
