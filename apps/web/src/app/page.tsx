'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Game } from '@/components/Game';
import { Lives } from '@/components/Lives';
import { Lobby } from '@/components/Lobby';
import { Painel } from '@/components/Painel';
import { PlayingCard } from '@/components/PlayingCard';
import { useRoom } from '@/lib/useRoom';

const NOME_SALVO = 'fodinha:nome';

export default function Home() {
  const {
    connection,
    room,
    error,
    clearError,
    createRoom,
    joinRoom,
    startMatch,
    bid,
    playCard,
    nextRound,
    leave,
  } = useRoom();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(window.localStorage.getItem(NOME_SALVO) ?? '');
    // Link compartilhado: ?mesa=ABCDE já chega com o código preenchido.
    const mesa = new URLSearchParams(window.location.search).get('mesa');
    if (mesa) setCode(mesa.toUpperCase());
  }, []);

  const submit = async (action: 'create' | 'join') => {
    setBusy(true);
    window.localStorage.setItem(NOME_SALVO, name.trim());
    await (action === 'create' ? createRoom(name.trim()) : joinRoom(code, name.trim()));
    setBusy(false);
  };

  if (room?.status === 'LOBBY') {
    return <Lobby room={room} onStart={startMatch} onLeave={leave} />;
  }
  if (room?.match) {
    return (
      <Game
        room={room}
        onBid={bid}
        onPlay={playCard}
        onNext={nextRound}
        onLeave={leave}
      />
    );
  }

  const nomeValido = name.trim().length >= 2;

  return (
    <Painel>
      {/*
        `min-h-0` + conteúdo com unidades fluidas (clamp/dvh) em vez de gaps
        fixos: numa janela baixa tudo encolhe junto, então nunca precisa
        rolar dentro do painel.
      */}
      <main className="mx-auto flex w-full max-w-md min-h-0 flex-1 flex-col justify-center gap-[min(2vh,1.5rem)] overflow-y-auto p-6">
        <header>
          {/* As cartas encostadas na borda: o baralho já está na mesa. */}
          <div className="mb-3 flex -space-x-5 pl-2">
            <PlayingCard card={{ rank: '3', suit: 'clubs' }} size="sm" className="-rotate-12" />
            <PlayingCard card={{ rank: 'A', suit: 'hearts' }} size="sm" className="-rotate-4" />
            <PlayingCard card={{ rank: '4', suit: 'diamonds' }} size="sm" className="rotate-6" />
            <PlayingCard card={null} size="sm" className="rotate-12" />
          </div>

          <h1 className="font-display text-[clamp(2.75rem,9vh,4.5rem)] leading-[0.85] font-black tracking-tight">
            Fodinha
          </h1>
          <p className="mt-2 max-w-xs text-sm leading-snug text-giz">
            Diga quantas vazas você faz. Errou por uma, paga uma vida. Sobra quem ainda
            tiver coração na mesa.
          </p>
          <div className="mt-2">
            <Lives lives={3} />
          </div>
        </header>

        <section className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[11px] tracking-[0.2em] text-giz">SEU NOME</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError();
              }}
              maxLength={20}
              placeholder="Como te chamam na mesa"
              className="rounded-xl bg-mesa/70 px-4 py-2.5 font-display text-xl placeholder:text-giz/50 focus:bg-mesa"
            />
          </label>

          <button
            type="button"
            disabled={!nomeValido || busy || connection !== 'online'}
            onClick={() => submit('create')}
            className="rounded-xl bg-lampada py-3 font-display text-xl font-black text-noite disabled:bg-mesa disabled:text-giz"
          >
            Abrir uma mesa
          </button>

          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-mesa-alta" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-giz">OU ENTRE</span>
            <span className="h-px flex-1 bg-mesa-alta" />
          </div>

          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase().slice(0, 5));
                clearError();
              }}
              placeholder="CÓDIGO"
              inputMode="text"
              autoCapitalize="characters"
              className="w-full min-w-0 rounded-xl bg-mesa/70 px-4 py-2.5 text-center font-mono text-xl tracking-[0.25em] placeholder:tracking-normal placeholder:text-giz/50 focus:bg-mesa"
            />
            <button
              type="button"
              disabled={!nomeValido || code.length !== 5 || busy || connection !== 'online'}
              onClick={() => submit('join')}
              className="shrink-0 rounded-xl bg-carta px-5 font-display text-xl font-black text-noite disabled:bg-mesa disabled:text-giz"
            >
              Entrar
            </button>
          </div>

          {(connection === 'offline' || error) && (
            <p aria-live="polite" className="text-center text-sm text-sangue">
              {connection === 'offline'
                ? 'Sem conexão com o servidor. Tentando de novo…'
                : error}
            </p>
          )}

          <Link
            href="/regras"
            className="text-center font-mono text-xs text-giz underline underline-offset-4 hover:text-carta"
          >
            nunca jogou? veja como se joga
          </Link>
        </section>
      </main>
    </Painel>
  );
}
