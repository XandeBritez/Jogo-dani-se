'use client';

import { PlayingCard } from '@/components/PlayingCard';
import type { Card } from '@/lib/types';

/** Fileira de cartas com uma legenda embaixo. */
export function Fileira({
  cartas,
  size = 'sm',
  legenda,
  destaque,
}: {
  cartas: (Card | null)[];
  size?: 'sm' | 'md';
  legenda?: string;
  /** Índice da carta em evidência, quando o exemplo tem uma vencedora. */
  destaque?: number;
}) {
  return (
    <figure className="my-4">
      <div className="flex flex-wrap items-end gap-1.5">
        {cartas.map((carta, i) => (
          <PlayingCard
            key={i}
            card={carta}
            size={size}
            animate={false}
            isManilha={destaque === i}
            className={destaque !== undefined && destaque !== i ? 'opacity-55' : ''}
          />
        ))}
      </div>
      {legenda && (
        <figcaption className="mt-2 text-[13px] leading-snug text-giz">{legenda}</figcaption>
      )}
    </figure>
  );
}

/** Duas cartas frente a frente, para comparações de força. */
export function Duelo({
  esquerda,
  direita,
  vence,
  nota,
}: {
  esquerda: Card;
  direita: Card;
  vence: 'esquerda' | 'direita';
  nota: string;
}) {
  return (
    <figure className="my-4 flex items-center gap-3">
      <PlayingCard
        card={esquerda}
        size="md"
        animate={false}
        isManilha={vence === 'esquerda'}
        className={vence === 'esquerda' ? '' : 'opacity-55'}
      />
      <span className="font-display text-2xl text-giz">vs</span>
      <PlayingCard
        card={direita}
        size="md"
        animate={false}
        isManilha={vence === 'direita'}
        className={vence === 'direita' ? '' : 'opacity-55'}
      />
      <figcaption className="flex-1 text-[13px] leading-snug text-giz">{nota}</figcaption>
    </figure>
  );
}
