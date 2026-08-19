'use client';

import { motion } from 'framer-motion';
import type { MatchView } from '@/lib/types';
import { Lives } from './Lives';
import { TurnClock } from './TurnClock';

interface Props {
  match: MatchView;
  isHost: boolean;
  /** Quando a próxima rodada abre sozinha. */
  turnEndsAt: number | null;
  onNext: () => void;
  onLeave: () => void;
}

/** Placar entre rodadas: quem acertou o palpite e quem pagou por errar. */
export function Scoreboard({ match, isHost, turnEndsAt, onNext, onLeave }: Props) {
  const results = match.lastRoundResults ?? [];
  const nomeDe = (id: string) => match.players.find((p) => p.id === id)?.name ?? '';
  const acabou = match.phase === 'MATCH_END';

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto w-full max-w-md rounded-2xl bg-mesa/70 p-4 backdrop-blur"
    >
      <h2 className="font-display text-3xl leading-none font-black">
        {acabou
          ? match.draw
            ? 'Empate: a mesa toda caiu junto'
            : `${nomeDe(match.winnerId ?? '')} venceu`
          : `Fim da rodada ${match.roundNumber}`}
      </h2>

      <ul className="mt-3 flex flex-col gap-2">
        {results.map((r) => (
          <li key={r.playerId} className="flex items-center justify-between gap-3">
            <span className="min-w-0 flex-1 truncate font-display text-lg">
              {nomeDe(r.playerId)}
            </span>
            <span className="font-mono text-xs text-giz">
              pediu {r.bid} · fez {r.tricksWon}
            </span>
            <span
              className={`w-12 text-right font-mono text-xs ${
                r.livesLost === 0 ? 'text-lampada' : 'text-sangue'
              }`}
            >
              {r.livesLost === 0 ? 'cravou' : `−${r.livesLost}`}
            </span>
            <Lives lives={r.livesRemaining} eliminated={r.eliminated} />
          </li>
        ))}
      </ul>

      {acabou ? (
        <button
          type="button"
          onClick={onLeave}
          className="mt-4 w-full rounded-xl bg-lampada py-3 font-display text-xl font-black text-noite active:scale-[.99]"
        >
          Jogar de novo
        </button>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={onNext}
              className="w-full rounded-xl bg-lampada py-3 font-display text-xl font-black text-noite active:scale-[.99]"
            >
              Próxima rodada
            </button>
          ) : (
            <p className="text-center text-sm text-giz">
              A próxima rodada começa sozinha.
            </p>
          )}
          <TurnClock endsAt={turnEndsAt} />
        </div>
      )}
    </motion.section>
  );
}
