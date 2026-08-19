import { describe, expect, it } from 'vitest';
import { mulberry32 } from './cards';
import {
  GameError,
  PlayerSeed,
  activePlayers,
  createMatch,
  forbiddenBidFor,
  maxCardsFor,
  nextRoundCards,
  placeBid,
  playCard,
  roundModeFor,
  startRound,
} from './engine';
import { STARTING_LIVES, type MatchState } from './types';

const seeds = (n: number): PlayerSeed[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Jogador ${i}` }));

function currentPlayerId(state: MatchState): string {
  return state.players[state.turnIndex].id;
}

/** Palpita por todos, escolhendo o menor valor legal para cada um. */
function bidAll(state: MatchState, bids?: number[]): MatchState {
  let next = state;
  let i = 0;
  while (next.phase === 'BIDDING') {
    const id = currentPlayerId(next);
    const forbidden = forbiddenBidFor(next, id);
    let bid = bids ? bids[i] : 0;
    if (!bids && forbidden === bid) bid = 1;
    next = placeBid(next, id, bid);
    i++;
  }
  return next;
}

/** Joga o primeiro slot disponível até a rodada fechar. */
function playOutRound(state: MatchState): MatchState {
  let next = state;
  while (next.phase === 'TRICKS') {
    const player = next.players[next.turnIndex];
    const slot = player.hand.findIndex((card) => card !== null);
    next = playCard(next, player.id, slot);
  }
  return next;
}

/** Avança o ciclo até a rodada com o número de cartas pedido. */
function roundWith(state: MatchState, cards: number): MatchState {
  let next = state;
  for (let i = 0; i < 20; i++) {
    next = startRound(next);
    if (next.cardsThisRound === cards) return next;
    next = playOutRound(bidAll(next));
  }
  throw new Error(`não alcançou a rodada de ${cards} cartas`);
}

describe('teto de cartas', () => {
  it('respeita as 39 cartas distribuíveis do baralho de 40', () => {
    expect(maxCardsFor(2)).toBe(9);
    expect(maxCardsFor(3)).toBe(9);
    expect(maxCardsFor(4)).toBe(9);
    expect(maxCardsFor(5)).toBe(7);
    expect(maxCardsFor(6)).toBe(6);
    expect(maxCardsFor(7)).toBe(5);
    expect(maxCardsFor(8)).toBe(4);
  });

  it('nunca distribui mais cartas do que o baralho tem', () => {
    for (let n = 2; n <= 8; n++) {
      expect(maxCardsFor(n) * n).toBeLessThanOrEqual(39);
    }
  });
});

describe('modo da rodada', () => {
  it('1 carta é poker indiano e o pico é cegueira total', () => {
    expect(roundModeFor(1, 6)).toBe('INDIAN');
    expect(roundModeFor(3, 6)).toBe('OPEN');
    expect(roundModeFor(6, 6)).toBe('BLIND');
  });
});

describe('ciclo sobe e desce', () => {
  it('sobe até o teto e volta', () => {
    const cap = 4;
    let cards = 0;
    let direction: 'up' | 'down' = 'up';
    const sequencia: number[] = [];
    for (let i = 0; i < 8; i++) {
      const next = nextRoundCards(cards, direction, cap);
      cards = next.cards;
      direction = next.direction;
      sequencia.push(cards);
    }
    expect(sequencia).toEqual([1, 2, 3, 4, 3, 2, 1, 2]);
  });

  it('reduz para o teto quando eliminações mudam o limite para baixo', () => {
    expect(nextRoundCards(9, 'up', 4)).toEqual({ cards: 4, direction: 'down' });
  });
});

describe('criação da partida', () => {
  it('recusa menos de 2 ou mais de 8 jogadores', () => {
    expect(() => createMatch('m', seeds(1))).toThrow(GameError);
    expect(() => createMatch('m', seeds(9))).toThrow(GameError);
  });

  it('começa com STARTING_LIVES vidas para todos', () => {
    const state = createMatch('m', seeds(4));
    expect(state.players.every((p) => p.lives === STARTING_LIVES)).toBe(true);
  });
});

describe('distribuição', () => {
  it('tira o vira e entrega os slots de cada jogador', () => {
    const state = startRound(createMatch('m', seeds(4), { seed: 7 }));
    expect(state.cardsThisRound).toBe(1);
    expect(state.vira).not.toBeNull();
    expect(state.players.every((p) => p.hand.length === 1)).toBe(true);
    expect(state.phase).toBe('BIDDING');
  });

  it('sorteia o vira mesmo na rodada cega, mas o mantém oculto até o fim dos palpites', () => {
    let state = createMatch('m', seeds(8), { seed: 3 });
    // 8 jogadores => teto 4 => a rodada 4 é o pico.
    for (let i = 0; i < 4; i++) {
      state = startRound(state);
      if (state.cardsThisRound === 4) break;
      state = playOutRound(bidAll(state));
    }
    expect(state.mode).toBe('BLIND');
    expect(state.vira).not.toBeNull();
    expect(state.viraRevealed).toBe(false);

    state = bidAll(state);
    expect(state.viraRevealed).toBe(true);
    expect(state.phase).toBe('TRICKS');
  });

  it('não distribui cartas repetidas entre as mãos e o vira', () => {
    let state = createMatch('m', seeds(8), { seed: 11 });
    for (let round = 0; round < 4; round++) {
      state = startRound(state);
      const cartas = state.players
        .flatMap((p) => p.hand)
        .concat([state.vira])
        .map((c) => `${c!.rank}${c!.suit}`);
      expect(new Set(cartas).size).toBe(cartas.length);
      state = playOutRound(bidAll(state));
    }
  });
});

describe('regra do gancho', () => {
  it('proíbe o dealer de fechar a soma no total de cartas', () => {
    let state = startRound(createMatch('m', seeds(3), { seed: 5, dealerIndex: 2 }));
    expect(state.cardsThisRound).toBe(1);

    state = placeBid(state, 'p0', 1);
    state = placeBid(state, 'p1', 0);
    // soma = 1, total = 1 => o dealer não pode palpitar 0.
    expect(forbiddenBidFor(state, 'p2')).toBe(0);
    expect(() => placeBid(state, 'p2', 0)).toThrow(GameError);
    expect(placeBid(state, 'p2', 1).phase).toBe('TRICKS');
  });

  it('não restringe nada quando a soma anterior já passou do total', () => {
    let state = createMatch('m', seeds(3), { seed: 5, dealerIndex: 2 });
    state = startRound(state);
    state = playOutRound(bidAll(state));
    state = startRound(state); // 2 cartas; o dealer girou para p0
    expect(state.cardsThisRound).toBe(2);
    expect(state.dealerIndex).toBe(0);

    state = placeBid(state, 'p1', 2);
    state = placeBid(state, 'p2', 2);
    // soma = 4 > 2 => proibido sairia negativo, logo não há restrição.
    expect(forbiddenBidFor(state, 'p0')).toBeNull();
    expect(placeBid(state, 'p0', 0).phase).toBe('TRICKS');
  });

  it('só restringe o último a falar', () => {
    const state = startRound(createMatch('m', seeds(3), { seed: 5, dealerIndex: 2 }));
    expect(forbiddenBidFor(state, 'p0')).toBeNull();
    expect(forbiddenBidFor(state, 'p1')).toBeNull();
  });

  it('só responde quando o dealer está de fato na vez', () => {
    let state = createMatch('m', seeds(3), { seed: 5, dealerIndex: 2 });
    state = startRound(state);
    state = playOutRound(bidAll(state));
    state = startRound(state); // 2 cartas, dealer girou para p0
    expect(state.cardsThisRound).toBe(2);
    expect(state.dealerIndex).toBe(0);

    // Com a soma ainda parcial o valor seria enganoso, então não há resposta.
    expect(forbiddenBidFor(state, 'p0')).toBeNull();
    state = placeBid(state, 'p1', 1);
    expect(forbiddenBidFor(state, 'p0')).toBeNull();

    state = placeBid(state, 'p2', 1);
    // Agora é a vez do dealer: soma = 2, total = 2 => proíbe 0.
    expect(forbiddenBidFor(state, 'p0')).toBe(0);
  });

  it('recusa palpite acima do número de cartas', () => {
    const state = startRound(createMatch('m', seeds(3), { seed: 5 }));
    expect(() => placeBid(state, currentPlayerId(state), 2)).toThrow(GameError);
  });
});

describe('ordem de jogo', () => {
  it('palpites começam à esquerda do dealer e terminam nele', () => {
    let state = startRound(createMatch('m', seeds(4), { seed: 9, dealerIndex: 1 }));
    expect(state.dealerIndex).toBe(1); // o dealer só gira a partir da 2ª rodada
    expect(currentPlayerId(state)).toBe('p2');

    state = placeBid(state, 'p2', 0);
    expect(currentPlayerId(state)).toBe('p3');
    state = placeBid(state, 'p3', 0);
    expect(currentPlayerId(state)).toBe('p0');
    state = placeBid(state, 'p0', 0);
    // o dealer fecha os palpites
    expect(currentPlayerId(state)).toBe('p1');
    expect(forbiddenBidFor(state, 'p1')).toBe(1);
  });

  it('gira o dealer a cada rodada', () => {
    let state = createMatch('m', seeds(4), { seed: 9, dealerIndex: 1 });
    state = startRound(state);
    expect(state.dealerIndex).toBe(1);
    state = playOutRound(bidAll(state));
    state = startRound(state);
    expect(state.dealerIndex).toBe(2);
  });

  it('a primeira vaza é puxada por quem palpitou primeiro', () => {
    const state = bidAll(startRound(createMatch('m', seeds(4), { seed: 9, dealerIndex: 1 })));
    expect(state.phase).toBe('TRICKS');
    expect(currentPlayerId(state)).toBe('p2');
  });

  it('recusa jogada fora da vez e slot já jogado', () => {
    let state = bidAll(startRound(createMatch('m', seeds(3), { seed: 4 })));
    const naVez = state.players[state.turnIndex];
    const foraDaVez = state.players.find((p) => p.id !== naVez.id)!;
    expect(() => playCard(state, foraDaVez.id, 0)).toThrow(GameError);

    state = playCard(state, naVez.id, 0);
    expect(() => playCard(state, naVez.id, 0)).toThrow(GameError);
  });

  it('quem vence a vaza puxa a próxima', () => {
    let state = createMatch('m', seeds(3), { seed: 8, dealerIndex: 2 });
    state = startRound(state);
    state = playOutRound(bidAll(state));
    state = startRound(state); // 2 cartas => 2 vazas
    state = bidAll(state);

    state = playCard(state, currentPlayerId(state), 0);
    state = playCard(state, currentPlayerId(state), 0);
    state = playCard(state, currentPlayerId(state), 0);

    expect(state.lastTrick).not.toBeNull();
    expect(currentPlayerId(state)).toBe(state.lastTrick!.winnerId);
  });
});

describe('pontuação', () => {
  it('desconta a diferença absoluta entre palpite e vazas', () => {
    let state = startRound(createMatch('m', seeds(3), { seed: 12, dealerIndex: 2 }));
    state = playOutRound(bidAll(state));

    expect(state.phase).toBe('ROUND_END');
    const resultados = state.lastRoundResults!;
    expect(resultados).toHaveLength(3);
    for (const r of resultados) {
      expect(r.livesLost).toBe(Math.abs(r.tricksWon - r.bid));
      expect(r.livesRemaining).toBe(STARTING_LIVES - r.livesLost);
    }
    // Uma rodada de 1 carta distribui exatamente 1 vaza.
    expect(resultados.reduce((t, r) => t + r.tricksWon, 0)).toBe(1);
  });

  it('distribui exatamente uma vaza por carta em rodadas longas', () => {
    let state = createMatch('m', seeds(4), { seed: 61, dealerIndex: 3 });
    state = roundWith(state, 4);

    state = playOutRound(bidAll(state));

    expect(state.phase).toBe('ROUND_END');
    expect(state.players.reduce((t, p) => t + p.tricksWon, 0)).toBe(4);
    expect(state.players.every((p) => p.hand.every((card) => card === null))).toBe(true);
    expect(state.currentTrick).toHaveLength(0);
  });

  it('elimina quem zera as vidas e nunca deixa vidas negativas', () => {
    let state = startRound(createMatch('m', seeds(3), { seed: 2, dealerIndex: 2 }));
    state.players[0].lives = 1;
    state.players[0].bid = null;
    state = bidAll(state, [1, 0, 1]);
    state = playOutRound(state);

    const p0 = state.players[0];
    if (p0.tricksWon !== 1) {
      expect(p0.lives).toBe(0);
      expect(p0.eliminated).toBe(true);
    }
    expect(state.players.every((p) => p.lives >= 0)).toBe(true);
  });
});

describe('partida completa', () => {
  it('chega ao fim com um vencedor e o teto acompanha as eliminações', () => {
    let state = createMatch('m', seeds(8), { seed: 2024 });
    let rodadas = 0;

    while (state.phase !== 'MATCH_END' && rodadas < 500) {
      state = startRound(state);
      if (state.phase === 'MATCH_END') break;
      rodadas++;

      const vivos = activePlayers(state).length;
      expect(state.cardsCap).toBe(maxCardsFor(vivos));
      expect(state.cardsThisRound).toBeLessThanOrEqual(state.cardsCap);
      expect(state.cardsThisRound * vivos).toBeLessThanOrEqual(39);

      state = playOutRound(bidAll(state));
      expect(state.currentTrick).toHaveLength(0);
    }

    expect(state.phase).toBe('MATCH_END');
    expect(rodadas).toBeLessThan(500);
    if (!state.draw) {
      expect(state.winnerId).not.toBeNull();
      expect(activePlayers(state)).toHaveLength(1);
    }
  });

  it('é determinística para a mesma seed', () => {
    const jogar = (seed: number) => {
      let state = createMatch('m', seeds(4), { seed });
      for (let i = 0; i < 5 && state.phase !== 'MATCH_END'; i++) {
        state = startRound(state);
        if (state.phase === 'MATCH_END') break;
        state = playOutRound(bidAll(state));
      }
      return state.players.map((p) => p.lives);
    };
    expect(jogar(77)).toEqual(jogar(77));
  });

  it('aceita rng injetado', () => {
    const state = startRound(createMatch('m', seeds(4)), mulberry32(1));
    expect(state.players.every((p) => p.hand.length === 1)).toBe(true);
  });
});
