/**
 * O contrato do WebSocket vem de `@fodinha/contract` — a mesma fonte que o
 * servidor usa para tipar o que projeta. Aqui ficam só as tabelas de
 * apresentação, que são assunto do cliente.
 */
export type {
  Ack,
  Card,
  MatchView,
  Phase,
  PlayedCard,
  PlayerCredentials,
  PlayerView,
  Rank,
  RoomStatus,
  RoomView,
  RoundMode,
  RoundResult,
  SlotView,
  Suit,
} from '@fodinha/contract';

import type { RoundMode, Suit } from '@fodinha/contract';

export const SUIT_SYMBOL: Record<Suit, string> = {
  clubs: '♣',
  hearts: '♥',
  spades: '♠',
  diamonds: '♦',
};

export const SUIT_IS_RED: Record<Suit, boolean> = {
  clubs: false,
  hearts: true,
  spades: false,
  diamonds: true,
};

/** Texto curto que explica a visibilidade da rodada corrente. */
export const MODE_LABEL: Record<RoundMode, string> = {
  INDIAN: 'Você vê as cartas dos outros, menos a sua',
  OPEN: 'Você vê só a sua mão',
  BLIND: 'Ninguém vê nada, nem o vira',
};
