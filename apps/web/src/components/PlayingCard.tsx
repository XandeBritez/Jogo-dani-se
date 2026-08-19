'use client';

import { motion } from 'framer-motion';
import { SUIT_SYMBOL, type Card, type Suit } from '@/lib/types';

/**
 * Só a altura é fixada: a largura sai da proporção real da carta
 * (167 x 243), então a arte nunca é cortada nem esticada.
 */
const SIZES = {
  sm: 'h-13',
  md: 'h-20',
  lg: 'h-28',
} as const;

const CARD_ASPECT = 'aspect-[167/243]';

export type CardSize = keyof typeof SIZES;

/** Nome do arquivo em `public/cartas`: rank + inicial do naipe, ex.: "QH". */
const SUIT_FILE: Record<Suit, string> = {
  clubs: 'C',
  diamonds: 'D',
  hearts: 'H',
  spades: 'S',
};

export function cardArt(card: Card): string {
  return `/cartas/${card.rank}${SUIT_FILE[card.suit]}.svg`;
}

interface Props {
  /** `null` = carta que este jogador não pode ver. Nunca deduza pelo modo. */
  card: Card | null;
  size?: CardSize;
  isManilha?: boolean;
  className?: string;
  /** Desligue onde a carta é ilustração, não jogada — como na página de regras. */
  animate?: boolean;
}

/** Verso do baralho: losangos, como o dorso de um baralho de truco. */
function Back({ className = '' }: { className?: string }) {
  return (
    <div
      className={`h-full w-full rounded-[--radius-carta] border border-mesa-alta bg-mesa ${className}`}
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(233,181,76,.14) 0 3px, transparent 3px 8px),' +
          'repeating-linear-gradient(-45deg, rgba(233,181,76,.14) 0 3px, transparent 3px 8px)',
      }}
      aria-hidden
    />
  );
}

export function PlayingCard({
  card,
  size = 'md',
  isManilha = false,
  className = '',
  animate = true,
}: Props) {
  const dimension = SIZES[size];

  if (!card) {
    return (
      <div className={`${dimension} ${CARD_ASPECT} shrink-0 ${className}`}>
        <Back />
      </div>
    );
  }

  return (
    <motion.div
      initial={animate ? { rotateY: 180, opacity: 0 } : false}
      animate={{ rotateY: 0, opacity: 1 }}
      transition={
        animate ? { type: 'spring', stiffness: 260, damping: 24 } : { duration: 0 }
      }
      className={`${dimension} ${CARD_ASPECT} relative shrink-0 overflow-hidden rounded-[--radius-carta] bg-carta ${className}`}
      style={{
        boxShadow: isManilha
          ? '0 0 0 2px var(--color-lampada), 0 6px 16px -6px rgba(0,0,0,.7)'
          : '0 6px 16px -8px rgba(0,0,0,.8)',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático em /public: o otimizador do Next não ajuda aqui. */}
      <img
        src={cardArt(card)}
        alt={`${card.rank} de ${SUIT_SYMBOL[card.suit]}`}
        loading="lazy"
        draggable={false}
        className="h-full w-full object-contain select-none"
      />
      {/* Na carta pequena o aro dourado já diz o que é; o selo não caberia. */}
      {isManilha && size !== 'sm' && (
        <span className="absolute top-0 left-1/2 -translate-x-1/2 rounded-b bg-lampada px-1.5 py-px font-mono text-[9px] font-bold tracking-wide text-noite">
          MANILHA
        </span>
      )}
    </motion.div>
  );
}
