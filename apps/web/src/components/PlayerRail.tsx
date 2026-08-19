'use client';

import { MODE_LABEL, type MatchView, type RoomView } from '@/lib/types';
import { Lives } from './Lives';
import { TurnArrow } from './TurnArrow';

interface Props {
  room: RoomView;
  match: MatchView;
  onLeave: () => void;
}

/**
 * A coluna da mesa: você em cima, o resto embaixo, todos com as vidas à vista.
 * Linhas compactas de propósito — com 8 jogadores ainda precisa caber sem
 * cortar ninguém. O rodapé carrega o código da sala, o botão de sair e a
 * ficha da rodada, tudo fora do caminho dos nomes.
 */
export function PlayerRail({ room, match, onLeave }: Props) {
  const you = match.players.find((p) => p.isYou);
  const outros = match.players.filter((p) => !p.isYou);
  const ordenado = you ? [you, ...outros] : outros;
  const conectado = (id: string) => room.seats.find((s) => s.id === id)?.connected ?? false;

  return (
    <aside className="flex shrink-0 flex-col gap-2 border-mesa-alta pb-2 md:h-full md:w-44 md:border-r md:pr-3 md:pb-0">
      <div className="flex gap-1.5 overflow-x-auto md:flex-1 md:flex-col md:overflow-x-visible md:overflow-y-auto">
        {ordenado.map((player) => {
          const offline = !conectado(player.id) && !player.eliminated;
          return (
            <div
              key={player.id}
              className={`flex min-w-32 shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors md:min-w-0 ${
                player.isTurn && !player.eliminated
                  ? 'bg-lampada/12 ring-1 ring-lampada/60'
                  : player.isYou
                    ? 'bg-mesa/70'
                    : 'bg-mesa/35'
              } ${player.eliminated ? 'opacity-45' : ''}`}
            >
              <span className="flex w-3 shrink-0 justify-center">
                {player.isTurn && !player.eliminated && <TurnArrow direction="right" />}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span
                    className={`truncate font-display text-xs leading-none font-bold ${
                      player.isYou ? 'text-carta' : ''
                    }`}
                  >
                    {player.name}
                  </span>
                  {player.isDealer && (
                    <span
                      className="shrink-0 rounded bg-lampada px-1.5 py-0.5 font-mono text-[9px] leading-none font-bold text-noite"
                      title="O pé: palpita por último"
                    >
                      PÉ
                    </span>
                  )}
                  {offline && (
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-sangue"
                      title="Caiu — a mesa joga por ele se o tempo acabar"
                    />
                  )}
                </div>

                <div className="mt-0.5 flex items-center gap-1.5">
                  <Lives lives={player.lives} eliminated={player.eliminated} size="xs" />
                  <span className="font-mono text-[10px] text-giz">
                    {player.eliminated
                      ? 'fora'
                      : player.bid === null
                        ? '—'
                        : `${player.tricksWon}/${player.bid}`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Código da sala, sair e a ficha da rodada — fora do caminho dos nomes. */}
      <div className="shrink-0 border-t border-mesa-alta px-1 pt-2 font-mono text-[10px] leading-tight text-giz md:mt-auto">
        <div className="flex items-center justify-between gap-2">
          <span className="tracking-[0.2em] text-lampada">{room.roomId}</span>
          <button
            type="button"
            onClick={onLeave}
            className="underline underline-offset-4 hover:text-carta"
          >
            sair
          </button>
        </div>
        <p className="mt-1.5">
          rodada {match.roundNumber} · {match.cardsThisRound}{' '}
          {match.cardsThisRound === 1 ? 'carta' : 'cartas'}
        </p>
        <p className="mt-0.5 text-lampada/80">{MODE_LABEL[match.mode]}</p>
      </div>
    </aside>
  );
}
