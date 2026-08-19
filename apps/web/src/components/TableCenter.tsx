'use client';

import { AnimatePresence, motion } from 'framer-motion';
import type { MatchView } from '@/lib/types';
import { PlayingCard } from './PlayingCard';

/**
 * O miolo da mesa: o vira aberto com o resto do baralho descansando em cima,
 * e as cartas da vaza caindo logo abaixo.
 */
export function TableCenter({ match }: { match: MatchView }) {
  const nomeDe = (playerId: string) =>
    match.players.find((p) => p.id === playerId)?.name ?? '';

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
      <div className="relative h-20 w-32">
        {/* Vira à direita, sempre com o valor à mostra. */}
        <div className="absolute top-0 right-0">
          <PlayingCard card={match.vira} size="md" />
          <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 font-mono text-[9px] tracking-[0.2em] text-giz">
            VIRA
          </span>
        </div>

        {/* Monte: encosta na quina do vira sem tapar a carta. */}
        <div className="absolute top-1 left-0">
          <div className="absolute top-1 left-1 rotate-6 opacity-50">
            <PlayingCard card={null} size="md" />
          </div>
          <div className="absolute top-0.5 left-0.5 rotate-3 opacity-75">
            <PlayingCard card={null} size="md" />
          </div>
          <PlayingCard card={null} size="md" />
        </div>
      </div>

      {/* A vaza em andamento, embaixo do monte. Sem vaza, não reserva espaço. */}
      <div className="flex items-start justify-center gap-1.5 empty:hidden">
        <AnimatePresence mode="popLayout">
          {match.currentTrick.map((play) => (
            <motion.div
              key={`${play.playerId}-${play.slot}`}
              layout
              initial={{ y: -34, opacity: 0, rotate: -8, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="flex flex-col items-center gap-0.5"
            >
              <PlayingCard
                card={play.card}
                size="md"
                isManilha={play.card.rank === match.manilhaRank}
              />
              <span className="max-w-16 truncate font-mono text-[10px] text-giz">
                {nomeDe(play.playerId)}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>

        {match.currentTrick.length === 0 && match.lastTrick && (
          <p className="self-center font-display text-lg text-giz">
            {nomeDe(match.lastTrick.winnerId)} levou a vaza
          </p>
        )}
      </div>
    </div>
  );
}
