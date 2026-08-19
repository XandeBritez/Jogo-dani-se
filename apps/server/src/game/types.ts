import type { PlayedCard, Phase, RoundMode, RoundResult } from '@fodinha/contract';
import type { Card } from './cards';

/**
 * `Phase` e `RoundMode` vêm do contrato: o cliente lê os dois.
 * INDIAN = 1 carta (mão própria oculta, alheias visíveis);
 * OPEN = intermediária; BLIND = pico do ciclo, com o vira oculto nos palpites.
 */
export type { Phase, RoundMode, RoundResult };

export interface PlayerState {
  id: string;
  name: string;
  lives: number;
  eliminated: boolean;
  /** Slot fixo por índice. `null` = carta já jogada. */
  hand: (Card | null)[];
  bid: number | null;
  tricksWon: number;
}

export type { PlayedCard };

export interface ResolvedTrick {
  cards: PlayedCard[];
  winnerId: string;
}

export interface MatchState {
  id: string;
  players: PlayerState[];
  /** Índice do jogador que distribui; dá o último palpite e carrega o gancho. */
  dealerIndex: number;
  roundNumber: number;
  cardsThisRound: number;
  /** Limite de cartas do ciclo atual, recalculado a cada rodada. */
  cardsCap: number;
  direction: 'up' | 'down';
  mode: RoundMode;
  vira: Card | null;
  viraRevealed: boolean;
  phase: Phase;
  /** Índice absoluto em `players` de quem deve agir. */
  turnIndex: number;
  currentTrick: PlayedCard[];
  trickLeaderIndex: number;
  lastTrick: ResolvedTrick | null;
  lastRoundResults: RoundResult[] | null;
  winnerId: string | null;
  /** `true` quando a partida termina sem nenhum sobrevivente. */
  draw: boolean;
  seed: number;
}

export const STARTING_LIVES = 10;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
