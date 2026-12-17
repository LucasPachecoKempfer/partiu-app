/** Ícones de traço do protótipo v4 (24x24, linha 2px). */
const CAMINHOS = {
  manha: "M4 18h16M7 18a5 5 0 0 1 10 0M12 6v3M5.6 10.6l1.8 1.4M18.4 10.6l-1.8 1.4",
  tarde:
    "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4",
  noite: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z",
  mais: "M12 5v14M5 12h14",
  x: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  ok: "M5 12.5l4.5 4.5L19 7.5",
  seta: "M5 12h14M13 6l6 6-6 6",
  voltar: "M15 6l-6 6 6 6",
  avancar: "M9 6l6 6-6 6",
  baixo: "M6 9l6 6 6-6",
  cima: "M6 15l6-6 6 6",
  relogio: "M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M12 7.5V12l3 2",
  local: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11ZM12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5",
  cal: "M4 8.5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3ZM4 10h16M8.5 3.5v4M15.5 3.5v4",
  // O assistente: uma estrela de quatro pontas com outra pequena ao lado.
  brilho: "M10 4l1.6 4.4L16 10l-4.4 1.6L10 16l-1.6-4.4L4 10l4.4-1.6ZM18 14.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8Z",
  lixeira: "M5 7h14M10 4h4M7 7l.8 11.6A1.5 1.5 0 0 0 9.3 20h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7M10 11v5M14 11v5",
  lapis: "M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5ZM14 7l3 3",
  microfone: "M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3ZM6 11.5a6 6 0 0 0 12 0M12 17.5v3",
  envelope: "M4 6.5h16v11H4ZM4.5 7l7.5 6 7.5-6",
  lupa: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.3 15.3L20 20",
  // "Gerar de novo": uma volta quase inteira com a ponta da seta em cima.
  de_novo: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v3.5H16",
  // "Abrir em tela cheia": duas setas para os cantos opostos.
  expandir: "M14 4.5h5.5V10M19.5 4.5L13.5 10.5M10 19.5H4.5V14M4.5 19.5l6-6",
} as const;

export type NomeIcone = keyof typeof CAMINHOS;

export function Icone({ nome, tamanho = 20, className }: { nome: NomeIcone; tamanho?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={tamanho}
      height={tamanho}
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={CAMINHOS[nome]} />
    </svg>
  );
}
