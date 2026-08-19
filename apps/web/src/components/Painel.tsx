'use client';

/**
 * A moldura do jogo: uma única mesa fechada, do mesmo tamanho em todas as
 * telas. No desktop cabe inteira na janela, sem rolagem; no celular ocupa tudo.
 */
export function Painel({
  children,
  header,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center md:p-5">
      <div className="flex min-h-dvh w-full flex-col overflow-hidden bg-noite/85 md:h-[min(92dvh,780px)] md:max-w-5xl md:min-h-0 md:rounded-2xl md:border md:border-mesa-alta md:shadow-[0_24px_70px_-30px_rgba(0,0,0,.9)]">
        {header}
        {children}
      </div>
    </div>
  );
}
