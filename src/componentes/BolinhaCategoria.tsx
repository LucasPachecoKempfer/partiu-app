import { ROTULO_CATEGORIA, type Categoria } from "@/dominio/tipos";

const COR: Record<Categoria, string> = {
  ar_livre: "bg-ar-livre",
  cultura: "bg-cultura",
  comida_festa: "bg-comida-festa",
  descanso: "bg-descanso",
};

/** Bolinha colorida de cada atividade. O nome da categoria vai para leitores de tela. */
export function BolinhaCategoria({ categoria, grande = false }: { categoria: Categoria; grande?: boolean }) {
  return (
    <span
      role="img"
      aria-label={ROTULO_CATEGORIA[categoria]}
      className={`inline-block shrink-0 rounded-full ${grande ? "size-6" : "size-3"} ${COR[categoria]}`}
    />
  );
}
