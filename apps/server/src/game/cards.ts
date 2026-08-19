/**
 * Baralho de Truco (40 cartas) e hierarquia de força.
 *
 * Força comum: 4 < 5 < 6 < 7 < Q < J < K < A < 2 < 3
 * Manilha: carta imediatamente superior ao Vira (cíclico: vira 3 -> manilha 4)
 * Desempate de naipes: Paus > Copas > Espadas > Ouros
 */

import type { Card, Rank, Suit } from '@fodinha/contract';

export type { Card, Rank, Suit };

/** Ordem crescente de força para desempate de naipes. */
export const SUITS: readonly Suit[] = ['diamonds', 'spades', 'hearts', 'clubs'];

/** Ordem crescente de força das cartas comuns. */
export const RANKS: readonly Rank[] = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];

export const DECK_SIZE = RANKS.length * SUITS.length; // 40

/** Identificador curto e estável de uma carta, ex.: "3c", "Qd". */
export function cardId(card: Card): string {
  return `${card.rank}${card.suit[0]}`;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

export type Rng = () => number;

/** PRNG determinístico e seedável, usado para partidas reproduzíveis em testes. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates. Não altera o array recebido. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Rank da manilha: o imediatamente superior ao Vira, com wrap de 3 para 4. */
export function manilhaRank(vira: Card): Rank {
  const index = RANKS.indexOf(vira.rank);
  return RANKS[(index + 1) % RANKS.length];
}

/**
 * Força absoluta de uma carta na rodada. Ordenação total: nunca há empate,
 * pois o naipe sempre desempata (regra do doc, válida para manilhas e comuns).
 */
export function cardStrength(card: Card, vira: Card): number {
  const suitWeight = SUITS.indexOf(card.suit);
  if (card.rank === manilhaRank(vira)) {
    return 1000 + suitWeight;
  }
  return RANKS.indexOf(card.rank) * SUITS.length + suitWeight;
}

export function isManilha(card: Card, vira: Card): boolean {
  return card.rank === manilhaRank(vira);
}

/** Índice da carta vencedora dentro da lista jogada na vaza. */
export function winningCardIndex(cards: readonly Card[], vira: Card): number {
  let best = 0;
  for (let i = 1; i < cards.length; i++) {
    if (cardStrength(cards[i], vira) > cardStrength(cards[best], vira)) {
      best = i;
    }
  }
  return best;
}
