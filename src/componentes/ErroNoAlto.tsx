/** O erro de uma gravação, no alto da tela, em coral. Sem mensagem, não desenha nada. */
export function ErroNoAlto({ mensagem }: { mensagem: string | null }) {
  if (!mensagem) return null;
  return (
    <p role="alert" className="rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
      {mensagem}
    </p>
  );
}
