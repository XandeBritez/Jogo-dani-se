/**
 * Contrato entre servidor e cliente.
 *
 * Este arquivo contém **apenas tipos** — nada de runtime — para que os dois
 * lados possam importá-lo sem etapa de build. É a fonte única do que trafega
 * pelo WebSocket: se um campo mudar aqui, os dois apps quebram na compilação,
 * que é exatamente o objetivo.
 */

export type Suit = 'diamonds' | 'spades' | 'hearts' | 'clubs';
export type Rank = '4' | '5' | '6' | '7' | 'Q' | 'J' | 'K' | 'A' | '2' | '3';

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type Phase = 'BIDDING' | 'TRICKS' | 'ROUND_END' | 'MATCH_END';

/** Visibilidade da rodada: 1 carta, intermediária, ou o pico às cegas. */
export type RoundMode = 'INDIAN' | 'OPEN' | 'BLIND';

export type RoomStatus = 'LOBBY' | 'IN_GAME' | 'FINISHED';

/** Um slot da mão. `card: null` = o destinatário não pode ver esta carta. */
export interface SlotView {
  slot: number;
  card: Card | null;
}

export interface PlayerView {
  id: string;
  name: string;
  lives: number;
  eliminated: boolean;
  bid: number | null;
  tricksWon: number;
  isYou: boolean;
  isDealer: boolean;
  isTurn: boolean;
  hand: SlotView[];
  cardsInHand: number;
}

export interface PlayedCard {
  playerId: string;
  slot: number;
  card: Card;
}

export interface RoundResult {
  playerId: string;
  bid: number;
  tricksWon: number;
  livesLost: number;
  livesRemaining: number;
  eliminated: boolean;
}

export interface MatchView {
  matchId: string;
  phase: Phase;
  mode: RoundMode;
  roundNumber: number;
  cardsThisRound: number;
  cardsCap: number;
  direction: 'up' | 'down';
  vira: Card | null;
  manilhaRank: Rank | null;
  currentTrick: PlayedCard[];
  lastTrick: { cards: PlayedCard[]; winnerId: string } | null;
  lastRoundResults: RoundResult[] | null;
  players: PlayerView[];
  yourTurn: boolean;
  /** Preenchido só para o último a palpitar, e só na vez dele. */
  forbiddenBid: number | null;
  winnerId: string | null;
  draw: boolean;
}

export interface RoomView {
  roomId: string;
  status: RoomStatus;
  you: { id: string; name: string; isHost: boolean };
  seats: { id: string; name: string; connected: boolean; isHost: boolean }[];
  match: MatchView | null;
  canStart: boolean;
  /**
   * Instante (epoch ms) em que o relógio do turno estoura e o servidor joga
   * pelo jogador da vez. `null` fora das fases jogáveis.
   */
  turnEndsAt: number | null;
}

/** Entregue apenas ao próprio jogador, no ack de entrada. */
export interface PlayerCredentials {
  roomId: string;
  playerId: string;
  token: string;
}

export type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };
