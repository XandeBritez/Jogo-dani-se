'use client';

const VIDAS_INICIAIS = 10;

interface Props {
  lives: number;
  eliminated?: boolean;
  /** 'xs' cabe as dez vidas na coluna estreita da mesa; 'lg' é a home e as regras. */
  size?: 'xs' | 'sm' | 'lg';
}

const TAMANHOS: Record<NonNullable<Props['size']>, { px: number; gap: string }> = {
  xs: { px: 7, gap: 'gap-px' },
  sm: { px: 12, gap: 'gap-0.75' },
  lg: { px: 16, gap: 'gap-1' },
};

/**
 * As vidas em corações. Cheio é vida que resta; vazio é vida que já foi —
 * fica só o contorno, sem cor.
 */
export function Lives({ lives, eliminated = false, size = 'sm' }: Props) {
  const { px, gap } = TAMANHOS[size];

  return (
    <span
      className={`inline-flex items-center ${gap}`}
      role="img"
      aria-label={eliminated ? 'Sem vidas' : `${lives} de ${VIDAS_INICIAIS} vidas`}
    >
      {Array.from({ length: VIDAS_INICIAIS }).map((_, i) => {
        const viva = i < lives;
        return (
          <svg
            key={i}
            width={px}
            height={px}
            viewBox="0 0 24 22"
            aria-hidden
            className={viva ? '' : 'opacity-45'}
          >
            <path
              d="M12 21.3 3.1 12.4a5.6 5.6 0 0 1 0-7.9 5.6 5.6 0 0 1 7.9 0l1 1 1-1a5.6 5.6 0 0 1 7.9 0 5.6 5.6 0 0 1 0 7.9z"
              fill={viva ? 'var(--color-sangue)' : 'none'}
              stroke={viva ? 'var(--color-sangue)' : 'var(--color-giz)'}
              strokeWidth={viva ? 1 : 1.6}
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </span>
  );
}
