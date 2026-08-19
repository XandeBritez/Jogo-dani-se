'use client';

import type { PlayerView } from '@/lib/types';
import { PlayingCard } from './PlayingCard';
import { TurnArrow } from './TurnArrow';

interface Props {
  player: PlayerView;
  manilhaRank: string | null;
  /** Posição na borda da mesa, aplicada só a partir do desktop. */
  position?: { x: string; y: string };
}

/**
 * O lugar de um adversário na mesa: só as cartas e o nome.
 * Vidas, palpite e vazas ficam na coluna lateral, para não poluir o feltro.
 */
export function Seat({ player, manilhaRank, position }: Props) {
  return (
    <div
      className="assento z-10"
      style={
        position ? ({ '--x': position.x, '--y': position.y } as React.CSSProperties) : undefined
      }
    >
      <div
        className={`relative flex flex-col items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
          player.isTurn && !player.eliminated ? 'na-vez bg-noite/60' : ''
        } ${player.eliminated ? 'opacity-35' : ''}`}
      >
        {player.isTurn && !player.eliminated && (
          <TurnArrow className="absolute -top-3 left-1/2 -translate-x-1/2" />
        )}

        <div className="flex h-13 items-end justify-center gap-0.5">
          {player.hand.map((slot) => (
            <PlayingCard
              key={slot.slot}
              card={slot.card}
              size="sm"
              isManilha={slot.card?.rank === manilhaRank}
            />
          ))}
        </div>

        <span className="max-w-24 truncate font-display text-sm leading-none font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">
          {player.name}
        </span>
      </div>
    </div>
  );
}
