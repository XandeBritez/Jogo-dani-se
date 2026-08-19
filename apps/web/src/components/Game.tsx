'use client';

import type { RoomView } from '@/lib/types';
import { BidBar } from './BidBar';
import { Hand } from './Hand';
import { Painel } from './Painel';
import { PlayerRail } from './PlayerRail';
import { Scoreboard } from './Scoreboard';
import { Table } from './Table';
import { TurnArrow } from './TurnArrow';
import { TurnClock } from './TurnClock';

interface Props {
  room: RoomView;
  onBid: (value: number) => void;
  onPlay: (slot: number) => void;
  onNext: () => void;
  onLeave: () => void;
}

export function Game({ room, onBid, onPlay, onNext, onLeave }: Props) {
  const match = room.match;
  if (!match) return null;

  const you = match.players.find((p) => p.isYou) ?? null;
  const daVez = match.players.find((p) => p.isTurn);
  const mostrarPlacar = match.phase === 'ROUND_END' || match.phase === 'MATCH_END';

  return (
    <Painel>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:flex-row">
        <PlayerRail room={room} match={match} onLeave={onLeave} />

        <div className="flex min-h-0 flex-1 flex-col">
          <Table
            match={match}
            overlay={
              mostrarPlacar ? (
                <Scoreboard
                  match={match}
                  isHost={room.you.isHost}
                  turnEndsAt={room.turnEndsAt}
                  onNext={onNext}
                  onLeave={onLeave}
                />
              ) : null
            }
          >
            {!mostrarPlacar && (
              <>
                {match.phase === 'BIDDING' && match.yourTurn ? (
                  <BidBar
                    cards={match.cardsThisRound}
                    forbidden={match.forbiddenBid}
                    onBid={onBid}
                  />
                ) : (
                  <p
                    className={`flex items-center gap-2 font-display text-xl ${
                      match.yourTurn ? 'text-lampada' : 'text-giz'
                    }`}
                  >
                    {match.yourTurn && <TurnArrow />}
                    {match.yourTurn
                      ? 'Sua vez: escolha uma carta'
                      : `Vez de ${daVez?.name ?? '—'}`}
                  </p>
                )}
                <TurnClock endsAt={room.turnEndsAt} />

                {you && (
                  <Hand
                    hand={you.hand}
                    manilhaRank={match.manilhaRank}
                    playable={match.phase === 'TRICKS' && match.yourTurn}
                    onPlay={onPlay}
                  />
                )}
              </>
            )}
          </Table>
        </div>
      </div>
    </Painel>
  );
}
