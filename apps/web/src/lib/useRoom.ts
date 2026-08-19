'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Ack, PlayerCredentials, RoomView } from './types';

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:3001';
const STORAGE_KEY = 'fodinha:credenciais';

function loadCredentials(): PlayerCredentials | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PlayerCredentials) : null;
  } catch {
    return null;
  }
}

function saveCredentials(creds: PlayerCredentials | null): void {
  if (typeof window === 'undefined') return;
  if (creds) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(creds));
  else window.localStorage.removeItem(STORAGE_KEY);
}

export type Connection = 'connecting' | 'online' | 'offline';

/**
 * Conexão com a mesa. O servidor é a única fonte de verdade: este hook não
 * calcula nada de jogo, só guarda a última projeção recebida.
 */
export function useRoom() {
  const socketRef = useRef<Socket | null>(null);
  const [connection, setConnection] = useState<Connection>('connecting');
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = io(SERVER_URL, { transports: ['websocket'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnection('online');
      // Reconexão silenciosa: se havia crachá guardado, volta para a cadeira.
      const creds = loadCredentials();
      if (!creds) return;
      socket.emit('room:rejoin', creds, (ack: Ack<PlayerCredentials>) => {
        if (!ack.ok) saveCredentials(null);
      });
    });
    socket.on('disconnect', () => setConnection('offline'));
    socket.on('room:state', (state: RoomView) => setRoom(state));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const send = useCallback(<T>(event: string, payload?: unknown): Promise<Ack<T>> => {
    const socket = socketRef.current;
    if (!socket) {
      return Promise.resolve({ ok: false, code: 'NO_SOCKET', message: 'Sem conexão' });
    }
    return new Promise((resolve) => {
      socket.emit(event, payload ?? {}, (ack: Ack<T>) => {
        if (!ack.ok) setError(ack.message);
        resolve(ack);
      });
    });
  }, []);

  const enter = useCallback(
    async (event: 'room:create' | 'room:join', payload: Record<string, unknown>) => {
      setError(null);
      const ack = await send<PlayerCredentials>(event, payload);
      if (ack.ok) saveCredentials(ack.data);
      return ack;
    },
    [send],
  );

  return {
    connection,
    room,
    error,
    clearError: useCallback(() => setError(null), []),
    createRoom: useCallback(
      (name: string) => enter('room:create', { name }),
      [enter],
    ),
    joinRoom: useCallback(
      (roomId: string, name: string) =>
        enter('room:join', { roomId: roomId.toUpperCase(), name }),
      [enter],
    ),
    startMatch: useCallback(() => send('game:start'), [send]),
    bid: useCallback((value: number) => send('game:bid', { bid: value }), [send]),
    playCard: useCallback((slot: number) => send('game:play', { slot }), [send]),
    nextRound: useCallback(() => send('game:next'), [send]),
    leave: useCallback(() => {
      saveCredentials(null);
      setRoom(null);
      socketRef.current?.disconnect();
      socketRef.current?.connect();
    }, []),
  };
}
