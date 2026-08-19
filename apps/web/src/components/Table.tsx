'use client';

import type { MatchView, RoomView } from '@/lib/types';
import { Seat } from './Seat';
import { TableCenter } from './TableCenter';

/**
 * Distribui os adversários pela borda da mesa: sobem pela esquerda, atravessam
 * o topo e descem pela direita. A base fica livre — é onde está a sua mão —
 * e o miolo também, para o vira e as vazas.
 */
function seatPosition(index: number, total: number): { x: string; y: string } {
  // `total` inclui você; os adversários dividem o percurso entre si.
  const t = (index + 1) / total;
  const LADO = 0.28; // fatia do percurso gasta em cada lateral

  if (t < LADO) {
    const p = t / LADO;
    return { x: '9%', y: `${64 - p * 46}%` };
  }
  if (t > 1 - LADO) {
    const p = (t - (1 - LADO)) / LADO;
    return { x: '91%', y: `${18 + p * 46}%` };
  }
  const p = (t - LADO) / (1 - 2 * LADO);
  return { x: `${16 + p * 68}%`, y: '13%' };
}

interface Props {
  match: MatchView;
  /** Controles e mão do jogador: ficam na base do feltro, dentro da mesa. */
  children: React.ReactNode;
  /** Sobreposto no miolo da mesa — hoje, o placar entre rodadas. */
  overlay?: React.ReactNode;
}

export function Table({ match, children, overlay }: Props) {
  const opponents = match.players.filter((p) => !p.isYou);
  const total = match.players.length;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col md:block">
      {/* O feltro toma o retângulo inteiro. */}
      <div className="feltro absolute inset-0 hidden rounded-2xl md:block" />

      {/*
        Celular: fita de assentos rolável. O `pt-4` existe porque rolagem
        horizontal corta o transbordo vertical — sem ele a seta some.
      */}
      <div className="relative flex shrink-0 items-start gap-2 overflow-x-auto pt-4 pb-2 md:block md:h-full md:overflow-visible md:p-0">
        {opponents.map((player, i) => (
          <Seat
            key={player.id}
            player={player}
            manilhaRank={match.manilhaRank}
            position={seatPosition(i, total)}
          />
        ))}
      </div>

      {/* O miolo: vira, monte e a vaza em andamento. */}
      <div className="relative min-h-36 flex-1 md:absolute md:inset-x-0 md:top-0 md:bottom-40 md:min-h-0">
        <TableCenter match={match} />
      </div>

      {/* Sua vez, relógio e mão — encostados na borda de baixo da mesa. */}
      <div className="relative flex shrink-0 flex-col items-center gap-2 pt-2 md:absolute md:inset-x-0 md:bottom-3 md:pt-0">
        {children}
      </div>

      {/* O placar cobre a mesa: entre rodadas, é a única coisa que importa. */}
      {overlay && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-noite/80 p-3 backdrop-blur-[2px]">
          {overlay}
        </div>
      )}
    </div>
  );
}
