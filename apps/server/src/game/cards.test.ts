import { describe, expect, it } from 'vitest';
import {
  Card,
  DECK_SIZE,
  cardStrength,
  createDeck,
  manilhaRank,
  mulberry32,
  shuffle,
  winningCardIndex,
} from './cards';

const card = (rank: Card['rank'], suit: Card['suit']): Card => ({ rank, suit });

describe('baralho', () => {
  it('tem 40 cartas sem repetição', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(DECK_SIZE);
    expect(new Set(deck.map((c) => `${c.rank}${c.suit}`)).size).toBe(DECK_SIZE);
  });

  it('embaralha sem perder nem duplicar cartas', () => {
    const deck = createDeck();
    const shuffled = shuffle(deck, mulberry32(42));
    expect(shuffled).toHaveLength(DECK_SIZE);
    expect(new Set(shuffled.map((c) => `${c.rank}${c.suit}`)).size).toBe(DECK_SIZE);
    expect(shuffled).not.toEqual(deck);
  });
});

describe('manilha', () => {
  it('é a carta imediatamente superior ao vira', () => {
    expect(manilhaRank(card('4', 'clubs'))).toBe('5');
    expect(manilhaRank(card('7', 'hearts'))).toBe('Q');
    expect(manilhaRank(card('A', 'spades'))).toBe('2');
  });

  it('faz wrap de 3 para 4', () => {
    expect(manilhaRank(card('3', 'diamonds'))).toBe('4');
  });

  it('bate qualquer carta comum, inclusive o 3', () => {
    const vira = card('3', 'diamonds'); // manilha = 4
    expect(cardStrength(card('4', 'diamonds'), vira)).toBeGreaterThan(
      cardStrength(card('3', 'clubs'), vira),
    );
  });
});

describe('força e desempate', () => {
  const vira = card('7', 'diamonds'); // manilha = Q

  it('respeita 4 < 5 < 6 < 7 < Q < J < K < A < 2 < 3', () => {
    const ordem: Card['rank'][] = ['4', '5', '6', '7', 'K', 'A', '2', '3'];
    for (let i = 1; i < ordem.length; i++) {
      expect(cardStrength(card(ordem[i], 'clubs'), vira)).toBeGreaterThan(
        cardStrength(card(ordem[i - 1], 'clubs'), vira),
      );
    }
  });

  it('desempata naipes na ordem paus > copas > espadas > ouros', () => {
    const naipes: Card['suit'][] = ['diamonds', 'spades', 'hearts', 'clubs'];
    for (let i = 1; i < naipes.length; i++) {
      expect(cardStrength(card('K', naipes[i]), vira)).toBeGreaterThan(
        cardStrength(card('K', naipes[i - 1]), vira),
      );
    }
  });

  it('desempata manilhas pelo naipe', () => {
    expect(cardStrength(card('Q', 'clubs'), vira)).toBeGreaterThan(
      cardStrength(card('Q', 'hearts'), vira),
    );
  });

  it('nunca produz empate entre cartas distintas', () => {
    const deck = createDeck();
    const forcas = deck.map((c) => cardStrength(c, vira));
    expect(new Set(forcas).size).toBe(DECK_SIZE);
  });
});

describe('vencedor da vaza', () => {
  const vira = card('4', 'diamonds'); // manilha = 5

  it('escolhe a manilha mesmo jogada por último', () => {
    const jogadas = [card('3', 'clubs'), card('A', 'clubs'), card('5', 'diamonds')];
    expect(winningCardIndex(jogadas, vira)).toBe(2);
  });

  it('escolhe a maior comum quando não há manilha', () => {
    const jogadas = [card('K', 'clubs'), card('3', 'diamonds'), card('7', 'clubs')];
    expect(winningCardIndex(jogadas, vira)).toBe(1);
  });
});
