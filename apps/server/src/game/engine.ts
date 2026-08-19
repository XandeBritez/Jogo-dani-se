/**
 * Motor de regras do Fodinha. TypeScript puro, sem I/O e sem dependências do
 * Nest: toda a autoridade sobre cartas ocultas vive aqui.
 */
import {
  Card,
  DECK_SIZE,
  Rng,
  createDeck,
  mulberry32,
  shuffle,
  winningCardIndex,
} from './cards';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  MatchState,
  PlayerState,
  ResolvedTrick,
  RoundMode,
  RoundResult,
  STARTING_LIVES,
} from './types';

export class GameError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'GameError';
  }
}

export interface PlayerSeed {
  id: string;
  name: string;
}

/**
 * Teto de cartas por rodada. O baralho tem 40 cartas e o Vira sempre sai do
 * topo, então sobram 39 para distribuir — por isso o pico de 9 cartas do
 * documento só é alcançável com até 4 jogadores.
 */
export function maxCardsFor(activePlayers: number): number {
  if (activePlayers <= 0) return 0;
  return Math.min(9, Math.floor((DECK_SIZE - 1) / activePlayers));
}

export function roundModeFor(cards: number, cap: number): RoundMode {
  if (cards === 1) return 'INDIAN';
  if (cards >= cap) return 'BLIND';
  return 'OPEN';
}

export function activePlayers(state: MatchState): PlayerState[] {
  return state.players.filter((p) => !p.eliminated);
}

function activeCount(state: MatchState): number {
  return activePlayers(state).length;
}

function nextActiveIndex(state: MatchState, from: number): number {
  const total = state.players.length;
  for (let step = 1; step <= total; step++) {
    const index = (from + step) % total;
    if (!state.players[index].eliminated) return index;
  }
  throw new GameError('NO_ACTIVE_PLAYERS', 'Nenhum jogador ativo na mesa');
}

function playerIndex(state: MatchState, playerId: string): number {
  const index = state.players.findIndex((p) => p.id === playerId);
  if (index < 0) {
    throw new GameError('UNKNOWN_PLAYER', `Jogador ${playerId} não está na partida`);
  }
  return index;
}

function cloneState(state: MatchState): MatchState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, hand: p.hand.slice() })),
    currentTrick: state.currentTrick.map((t) => ({ ...t })),
    lastTrick: state.lastTrick
      ? { winnerId: state.lastTrick.winnerId, cards: state.lastTrick.cards.map((c) => ({ ...c })) }
      : null,
    lastRoundResults: state.lastRoundResults?.map((r) => ({ ...r })) ?? null,
  };
}

export function createMatch(
  id: string,
  seeds: readonly PlayerSeed[],
  options: { seed?: number; dealerIndex?: number } = {},
): MatchState {
  if (seeds.length < MIN_PLAYERS || seeds.length > MAX_PLAYERS) {
    throw new GameError(
      'INVALID_PLAYER_COUNT',
      `Fodinha aceita de ${MIN_PLAYERS} a ${MAX_PLAYERS} jogadores`,
    );
  }
  const ids = new Set(seeds.map((s) => s.id));
  if (ids.size !== seeds.length) {
    throw new GameError('DUPLICATE_PLAYER', 'Ids de jogadores devem ser únicos');
  }

  return {
    id,
    players: seeds.map((seed) => ({
      id: seed.id,
      name: seed.name,
      lives: STARTING_LIVES,
      eliminated: false,
      hand: [],
      bid: null,
      tricksWon: 0,
    })),
    dealerIndex: options.dealerIndex ?? seeds.length - 1,
    roundNumber: 0,
    cardsThisRound: 0,
    cardsCap: maxCardsFor(seeds.length),
    direction: 'up',
    mode: 'INDIAN',
    vira: null,
    viraRevealed: false,
    phase: 'ROUND_END',
    turnIndex: 0,
    currentTrick: [],
    trickLeaderIndex: 0,
    lastTrick: null,
    lastRoundResults: null,
    winnerId: null,
    draw: false,
    seed: options.seed ?? 1,
  };
}

/**
 * Sequência "sobe e desce" com teto dinâmico: eliminações reduzem a mesa e
 * elevam o teto, então ele é recalculado a cada rodada.
 */
export function nextRoundCards(
  current: number,
  direction: 'up' | 'down',
  cap: number,
): { cards: number; direction: 'up' | 'down' } {
  if (cap <= 1) return { cards: 1, direction: 'up' };
  if (current === 0) return { cards: 1, direction: 'up' };
  if (current > cap) return { cards: cap, direction: 'down' };

  if (direction === 'up') {
    if (current >= cap) return { cards: cap - 1, direction: 'down' };
    return { cards: current + 1, direction: 'up' };
  }
  if (current <= 1) return { cards: 2, direction: 'up' };
  return { cards: current - 1, direction: 'down' };
}

/** INIT_ROUND + DEAL: embaralha, tira o Vira e distribui os slots. */
export function startRound(state: MatchState, rng?: Rng): MatchState {
  if (state.phase === 'MATCH_END') {
    throw new GameError('MATCH_OVER', 'A partida já terminou');
  }
  if (state.roundNumber > 0 && state.phase !== 'ROUND_END') {
    throw new GameError('ROUND_IN_PROGRESS', 'A rodada atual ainda não terminou');
  }

  const next = cloneState(state);
  const alive = activeCount(next);
  if (alive < MIN_PLAYERS) {
    return finishMatch(next);
  }

  if (next.roundNumber > 0) {
    next.dealerIndex = nextActiveIndex(next, next.dealerIndex);
  } else if (next.players[next.dealerIndex].eliminated) {
    next.dealerIndex = nextActiveIndex(next, next.dealerIndex);
  }

  next.cardsCap = maxCardsFor(alive);
  const progression = nextRoundCards(next.cardsThisRound, next.direction, next.cardsCap);
  next.cardsThisRound = progression.cards;
  next.direction = progression.direction;
  next.mode = roundModeFor(next.cardsThisRound, next.cardsCap);
  next.roundNumber += 1;

  const random = rng ?? mulberry32(next.seed + next.roundNumber);
  const deck = shuffle(createDeck(), random);

  // O Vira é sempre sorteado no DEAL — ele define a manilha no estado do
  // servidor. Só a sua *visibilidade* muda na rodada cega.
  next.vira = deck.pop() as Card;
  next.viraRevealed = next.mode !== 'BLIND';

  for (const player of next.players) {
    player.bid = null;
    player.tricksWon = 0;
    player.hand = player.eliminated ? [] : deck.splice(0, next.cardsThisRound);
  }

  next.phase = 'BIDDING';
  next.currentTrick = [];
  next.lastTrick = null;
  next.lastRoundResults = null;
  // Palpites começam à esquerda do dealer; o dealer ("o pé") fecha e carrega o gancho.
  next.turnIndex = nextActiveIndex(next, next.dealerIndex);
  next.trickLeaderIndex = next.turnIndex;
  return next;
}

/**
 * Palpite proibido para o último a falar, ou `null` quando não há restrição.
 *
 * Só responde quando o dealer está de fato na vez: antes disso a soma dos
 * palpites ainda é parcial e o valor seria enganoso para o cliente.
 */
export function forbiddenBidFor(state: MatchState, playerId: string): number | null {
  const index = playerIndex(state, playerId);
  if (state.phase !== 'BIDDING') return null;
  if (index !== state.dealerIndex || state.turnIndex !== state.dealerIndex) return null;

  const sum = activePlayers(state).reduce((total, p) => total + (p.bid ?? 0), 0);
  const forbidden = state.cardsThisRound - sum;
  if (forbidden < 0 || forbidden > state.cardsThisRound) return null;
  return forbidden;
}

export function placeBid(state: MatchState, playerId: string, bid: number): MatchState {
  if (state.phase !== 'BIDDING') {
    throw new GameError('WRONG_PHASE', 'Não é a fase de palpites');
  }
  const index = playerIndex(state, playerId);
  if (index !== state.turnIndex) {
    throw new GameError('OUT_OF_TURN', 'Não é a vez deste jogador palpitar');
  }
  if (!Number.isInteger(bid) || bid < 0 || bid > state.cardsThisRound) {
    throw new GameError('INVALID_BID', `Palpite deve estar entre 0 e ${state.cardsThisRound}`);
  }
  if (forbiddenBidFor(state, playerId) === bid) {
    throw new GameError('HOOK_RULE', `O gancho proíbe o palpite ${bid} para o último jogador`);
  }

  const next = cloneState(state);
  next.players[index].bid = bid;

  const pending = activePlayers(next).some((p) => p.bid === null);
  if (pending) {
    next.turnIndex = nextActiveIndex(next, index);
    return next;
  }

  // REVEAL_VIRA: só existe na rodada cega, logo após o último palpite.
  next.viraRevealed = true;
  next.phase = 'TRICKS';
  next.turnIndex = next.trickLeaderIndex;
  return next;
}

/**
 * PLAY_CARD: o cliente informa apenas o slot. O servidor resolve a carta real,
 * remove-a da mão e devolve o estado com a carta revelada na mesa.
 */
export function playCard(state: MatchState, playerId: string, slot: number): MatchState {
  if (state.phase !== 'TRICKS') {
    throw new GameError('WRONG_PHASE', 'Não é a fase de vazas');
  }
  const index = playerIndex(state, playerId);
  if (index !== state.turnIndex) {
    throw new GameError('OUT_OF_TURN', 'Não é a vez deste jogador');
  }

  const next = cloneState(state);
  const player = next.players[index];
  if (!Number.isInteger(slot) || slot < 0 || slot >= player.hand.length) {
    throw new GameError('INVALID_SLOT', `Slot ${slot} não existe`);
  }
  const card = player.hand[slot];
  if (card === null) {
    throw new GameError('SLOT_ALREADY_PLAYED', `Slot ${slot} já foi jogado`);
  }

  // Fodinha não obriga a seguir o naipe puxado.
  player.hand[slot] = null;
  next.currentTrick.push({ playerId, slot, card });

  const alive = activeCount(next);
  if (next.currentTrick.length < alive) {
    next.turnIndex = nextActiveIndex(next, index);
    return next;
  }

  return resolveTrick(next);
}

function resolveTrick(state: MatchState): MatchState {
  const vira = state.vira as Card;
  const winner = state.currentTrick[
    winningCardIndex(
      state.currentTrick.map((play) => play.card),
      vira,
    )
  ];
  const winnerIndex = playerIndex(state, winner.playerId);
  state.players[winnerIndex].tricksWon += 1;

  const resolved: ResolvedTrick = {
    cards: state.currentTrick,
    winnerId: winner.playerId,
  };
  state.lastTrick = resolved;
  state.currentTrick = [];

  const tricksPlayed = activePlayers(state).reduce((total, p) => total + p.tricksWon, 0);
  if (tricksPlayed >= state.cardsThisRound) {
    return scoreRound(state);
  }

  // Quem vence a vaza puxa a próxima.
  state.trickLeaderIndex = winnerIndex;
  state.turnIndex = winnerIndex;
  return state;
}

/** SCORE_ROUND + CHECK_ELIMINATION. */
function scoreRound(state: MatchState): MatchState {
  const results: RoundResult[] = [];

  for (const player of state.players) {
    if (player.eliminated) continue;
    const bid = player.bid ?? 0;
    const livesLost = Math.abs(player.tricksWon - bid);
    player.lives = Math.max(0, player.lives - livesLost);
    if (player.lives === 0) player.eliminated = true;
    results.push({
      playerId: player.id,
      bid,
      tricksWon: player.tricksWon,
      livesLost,
      livesRemaining: player.lives,
      eliminated: player.eliminated,
    });
  }

  state.lastRoundResults = results;
  state.phase = 'ROUND_END';

  if (activeCount(state) < MIN_PLAYERS) {
    return finishMatch(state);
  }
  return state;
}

function finishMatch(state: MatchState): MatchState {
  const survivors = activePlayers(state);
  state.phase = 'MATCH_END';
  // Empate quando o último round elimina todos os sobreviventes de uma vez.
  state.winnerId = survivors.length === 1 ? survivors[0].id : null;
  state.draw = survivors.length === 0;
  return state;
}
