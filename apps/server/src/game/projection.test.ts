import { describe, expect, it } from 'vitest';
import {
  PlayerSeed,
  createMatch,
  forbiddenBidFor,
  placeBid,
  playCard,
  startRound,
} from './engine';
import { projectFor } from './projection';
import type { MatchState } from './types';

const seeds = (n: number): PlayerSeed[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Jogador ${i}` }));

function bidAll(state: MatchState): MatchState {
  let next = state;
  while (next.phase === 'BIDDING') {
    const id = next.players[next.turnIndex].id;
    const bid = forbiddenBidFor(next, id) === 0 ? 1 : 0;
    next = placeBid(next, id, bid);
  }
  return next;
}

function playOutRound(state: MatchState): MatchState {
  let next = state;
  while (next.phase === 'TRICKS') {
    const player = next.players[next.turnIndex];
    next = playCard(
      next,
      player.id,
      player.hand.findIndex((card) => card !== null),
    );
  }
  return next;
}

/** Avança até a rodada com o número de cartas pedido. */
function roundWith(state: MatchState, cards: number): MatchState {
  let next = state;
  for (let i = 0; i < 20; i++) {
    next = startRound(next);
    if (next.cardsThisRound === cards) return next;
    next = playOutRound(bidAll(next));
  }
  throw new Error(`não alcançou a rodada de ${cards} cartas`);
}

const handOf = (view: ReturnType<typeof projectFor>, id: string) =>
  view.players.find((p) => p.id === id)!.hand;

describe('rodada de 1 carta (poker indiano)', () => {
  const state = startRound(createMatch('m', seeds(4), { seed: 31 }));
  const view = projectFor(state, 'p0');

  it('oculta a própria mão', () => {
    expect(handOf(view, 'p0').every((slot) => slot.card === null)).toBe(true);
  });

  it('revela as mãos dos adversários', () => {
    for (const id of ['p1', 'p2', 'p3']) {
      expect(handOf(view, id).every((slot) => slot.card !== null)).toBe(true);
    }
  });

  it('mostra o vira e a manilha', () => {
    expect(view.vira).not.toBeNull();
    expect(view.manilhaRank).not.toBeNull();
  });
});

describe('rodadas intermediárias', () => {
  const state = roundWith(createMatch('m', seeds(4), { seed: 17 }), 3);
  const view = projectFor(state, 'p0');

  it('mostra a própria mão', () => {
    expect(view.mode).toBe('OPEN');
    expect(handOf(view, 'p0')).toHaveLength(3);
    expect(handOf(view, 'p0').every((slot) => slot.card !== null)).toBe(true);
  });

  it('oculta as mãos dos adversários mas expõe a contagem de cartas', () => {
    const adversario = view.players.find((p) => p.id === 'p1')!;
    expect(adversario.hand.every((slot) => slot.card === null)).toBe(true);
    expect(adversario.cardsInHand).toBe(3);
  });

  it('mostra o vira', () => {
    expect(view.vira).not.toBeNull();
  });
});

describe('rodada de pico (cegueira total)', () => {
  it('oculta tudo, inclusive o vira, durante os palpites', () => {
    const state = roundWith(createMatch('m', seeds(8), { seed: 23 }), 4);
    expect(state.mode).toBe('BLIND');
    const view = projectFor(state, 'p0');

    expect(view.vira).toBeNull();
    expect(view.manilhaRank).toBeNull();
    for (const player of view.players) {
      expect(player.hand.every((slot) => slot.card === null)).toBe(true);
      expect(player.cardsInHand).toBe(4);
    }
  });

  it('revela o vira depois do último palpite, mas mantém as mãos ocultas', () => {
    const state = bidAll(roundWith(createMatch('m', seeds(8), { seed: 23 }), 4));
    const view = projectFor(state, 'p0');

    expect(view.phase).toBe('TRICKS');
    expect(view.vira).not.toBeNull();
    expect(view.players.every((p) => p.hand.every((slot) => slot.card === null))).toBe(true);
  });
});

describe('revelação ao jogar', () => {
  it('a carta some da mão oculta e aparece na mesa para todos', () => {
    let state = bidAll(startRound(createMatch('m', seeds(4), { seed: 44 })));
    const jogador = state.players[state.turnIndex];
    const cartaReal = jogador.hand[0]!;

    state = playCard(state, jogador.id, 0);

    const viewDono = projectFor(state, jogador.id);
    expect(handOf(viewDono, jogador.id)).toHaveLength(0);
    expect(viewDono.currentTrick[0].card).toEqual(cartaReal);

    const espectador = projectFor(state, null);
    expect(espectador.currentTrick[0].card).toEqual(cartaReal);
  });
});

describe('espectador', () => {
  it('não vê mão nenhuma, nem na rodada de poker indiano', () => {
    const state = startRound(createMatch('m', seeds(4), { seed: 31 }));
    const view = projectFor(state, null);
    expect(view.players.every((p) => p.hand.every((slot) => slot.card === null))).toBe(true);
    expect(view.yourTurn).toBe(false);
    expect(view.forbiddenBid).toBeNull();
  });
});

describe('vazamento de dados', () => {
  it('nenhuma carta oculta aparece no JSON serializado', () => {
    const state = roundWith(createMatch('m', seeds(4), { seed: 17 }), 3);
    const alvo = state.players.find((p) => p.id === 'p1')!;
    const json = JSON.stringify(projectFor(state, 'p0'));

    for (const card of alvo.hand) {
      const naMesa = state.currentTrick.some(
        (play) => play.card.rank === card!.rank && play.card.suit === card!.suit,
      );
      if (naMesa) continue;
      expect(json).not.toContain(`"rank":"${card!.rank}","suit":"${card!.suit}"`);
    }
  });

  it('nunca vaza carta oculta para nenhum viewer em nenhuma fase da rodada', () => {
    // Repete o que o gateway fará: uma projeção por socket a cada mudança de estado.
    const auditar = (state: MatchState) => {
      const viewers: (string | null)[] = [...state.players.map((p) => p.id), null];
      for (const viewer of viewers) {
        const json = JSON.stringify(projectFor(state, viewer));
        for (const dono of state.players) {
          const podeVer =
            viewer !== null &&
            (state.mode === 'INDIAN'
              ? dono.id !== viewer
              : state.mode === 'OPEN' && dono.id === viewer);
          if (podeVer) continue;
          for (const carta of dono.hand) {
            if (carta === null) continue; // já jogada: é pública na mesa
            expect(json).not.toContain(`"rank":"${carta.rank}","suit":"${carta.suit}"`);
          }
        }
      }
    };

    for (const [jogadores, cartas] of [
      [4, 1], // poker indiano
      [4, 3], // rodada aberta
      [8, 4], // pico cego
    ] as const) {
      let state = roundWith(createMatch('m', seeds(jogadores), { seed: 99 }), cartas);
      auditar(state);
      while (state.phase === 'BIDDING') {
        const id = state.players[state.turnIndex].id;
        state = placeBid(state, id, forbiddenBidFor(state, id) === 0 ? 1 : 0);
        auditar(state);
      }
      while (state.phase === 'TRICKS') {
        const player = state.players[state.turnIndex];
        state = playCard(
          state,
          player.id,
          player.hand.findIndex((card) => card !== null),
        );
        auditar(state);
      }
    }
  });

  it('marca a vez e o palpite proibido apenas para o destinatário certo', () => {
    let state = startRound(createMatch('m', seeds(3), { seed: 5, dealerIndex: 2 }));
    state = placeBid(state, 'p0', 1);
    state = placeBid(state, 'p1', 0);

    expect(projectFor(state, 'p2').yourTurn).toBe(true);
    expect(projectFor(state, 'p2').forbiddenBid).toBe(0);
    expect(projectFor(state, 'p0').yourTurn).toBe(false);
    expect(projectFor(state, 'p0').forbiddenBid).toBeNull();
  });
});
