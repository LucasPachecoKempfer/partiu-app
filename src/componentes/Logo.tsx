/** Logo do protótipo v4: calendário com óculos de sol. Cor da tinta ainda em teste (preto ou verde). */
export function Logo({ tamanho = 40, comNome = true }: { tamanho?: number; comNome?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" width={tamanho} height={tamanho} aria-hidden={comNome} role={comNome ? undefined : "img"}>
        {!comNome && <title>Partiu</title>}
        <rect x="7.5" y="10.5" width="49" height="46" rx="10" fill="#FCFAF7" stroke="#1F2A2E" strokeWidth="5" />
        <path d="M10 24v-3.5a7.5 7.5 0 0 1 7.5-7.5h29a7.5 7.5 0 0 1 7.5 7.5V24Z" fill="#F06B4F" />
        <rect x="18" y="4" width="6" height="14" rx="3" fill="#1F2A2E" />
        <rect x="40" y="4" width="6" height="14" rx="3" fill="#1F2A2E" />
        <rect x="14" y="31" width="36" height="4" rx="2" fill="#1F2A2E" />
        <path
          d="M17 33h12l-1.4 6.6a3 3 0 0 1-2.9 2.4h-3.4a3 3 0 0 1-2.9-2.4ZM35 33h12l-1.4 6.6a3 3 0 0 1-2.9 2.4h-3.4a3 3 0 0 1-2.9-2.4Z"
          fill="#1F2A2E"
        />
      </svg>
      {comNome && <span className="font-titulo text-[1.6em] font-bold tracking-tight text-texto">Partiu</span>}
    </span>
  );
}
