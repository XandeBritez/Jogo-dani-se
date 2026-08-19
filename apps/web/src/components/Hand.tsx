'use client';

import { motion } from 'framer-motion';
import { SUIT_SYMBOL, type Rank, type SlotView } from '@/lib/types';
import { PlayingCard } from './PlayingCard';

interface Props {
  hand: SlotView[];
  manilhaRank: Rank | null;
  playable: boolean;
  onPlay: (slot: number) => void;
}

/** Sua mão, em leque. Carta oculta continua clicável: você joga o slot, não a carta. */
export function Hand({ hand, manilhaRank, playable, onPlay }: Props) {
  const spread = Math.min(hand.length * 7, 34);
  const step = hand.length > 1 ? spread / (hand.length - 1) : 0;

  return (
    <div className="flex items-end justify-center">
      {hand.map((slot, index) => {
        const angle = hand.length > 1 ? -spread / 2 + index * step : 0;
        const label = slot.card
          ? `Jogar ${slot.card.rank} de ${SUIT_SYMBOL[slot.card.suit]}`
          : `Jogar carta ${index + 1} (você não sabe qual é)`;

        return (
          <motion.button
            key={slot.slot}
            type="button"
            disabled={!playable}
            onClick={() => onPlay(slot.slot)}
            aria-label={label}
            className="-mx-2 origin-bottom rounded-[--radius-carta] disabled:cursor-not-allowed"
            style={{ rotate: `${angle}deg` }}
            whileHover={playable ? { y: -14, scale: 1.04, zIndex: 10 } : undefined}
            whileTap={playable ? { y: -8, scale: 0.98 } : undefined}
          >
            <PlayingCard
              card={slot.card}
              size="lg"
              isManilha={slot.card?.rank === manilhaRank}
              className={playable ? '' : 'opacity-70'}
            />
          </motion.button>
        );
      })}
    </div>
  );
}
