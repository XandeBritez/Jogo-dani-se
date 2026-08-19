'use client';

import type { RoomView } from '@/lib/types';
import { Painel } from './Painel';

interface Props {
  room: RoomView;
  onStart: () => void;
  onLeave: () => void;
}

export function Lobby({ room, onStart, onLeave }: Props) {
  const faltam = 2 - room.seats.length;

  return (
    <Painel>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 overflow-y-auto p-6">
      <header className="text-center">
        <p className="font-mono text-[11px] tracking-[0.3em] text-giz">CÓDIGO DA MESA</p>
        <p className="font-mono text-6xl font-bold tracking-[0.15em] text-lampada">
          {room.roomId}
        </p>
        <p className="mt-2 text-sm text-giz">Passe o código para a galera entrar.</p>
      </header>

      <ul className="flex flex-col gap-2">
        {room.seats.map((seat) => (
          <li
            key={seat.id}
            className="flex items-center justify-between rounded-xl bg-mesa/60 px-4 py-3"
          >
            <span className="flex items-center gap-2 font-display text-xl">
              {seat.name}
              {seat.id === room.you.id && (
                <span className="font-mono text-[10px] text-giz">você</span>
              )}
            </span>
            {seat.isHost && (
              <span className="rounded bg-lampada px-1.5 font-mono text-[10px] font-bold text-noite">
                ANFITRIÃO
              </span>
            )}
          </li>
        ))}
        {Array.from({ length: Math.max(0, faltam) }).map((_, i) => (
          <li
            key={`vazia-${i}`}
            className="rounded-xl border border-dashed border-mesa-alta px-4 py-3 text-sm text-giz"
          >
            Cadeira vazia
          </li>
        ))}
      </ul>

      {room.you.isHost ? (
        <button
          type="button"
          disabled={!room.canStart}
          onClick={onStart}
          className="rounded-xl bg-lampada py-4 font-display text-2xl font-black text-noite disabled:bg-mesa disabled:text-giz"
        >
          {room.canStart ? 'Começar a partida' : 'Faltam jogadores'}
        </button>
      ) : (
        <p className="text-center text-sm text-giz">
          O anfitrião começa quando a mesa estiver pronta.
        </p>
      )}

      <button
        type="button"
        onClick={onLeave}
        className="text-center font-mono text-xs text-giz underline underline-offset-4"
      >
        sair da mesa
      </button>
      </main>
    </Painel>
  );
}
