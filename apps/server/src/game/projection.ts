/**
 * Projeção do estado autoritativo para cada socket.
 *
 * Nunca envie `MatchState` bruto para o cliente: cartas ocultas só existem no
 * servidor. Aqui cada slot vira `{ slot, card }` com `card: null` quando o
 * destinatário não pode vê-la.
 */
import type { MatchView, PlayerView, RoundMode, SlotView } from '@fodinha/contract';
import type { Card } from './cards';
import { manilhaRank } from './cards';
import { forbiddenBidFor } from './engine';
import type { MatchState } from './types';

export type { MatchView, PlayerView, SlotView };

/** Matriz de visibilidade do documento, em uma única função. */
function canSeeHand(mode: RoundMode, isOwner: boolean): boolean {
  switch (mode) {
    case 'INDIAN':
      // Poker indiano: o jogador vê todo mundo, menos a própria mão.
      return !isOwner;
    case 'OPEN':
      return isOwner;
    case 'BLIND':
      return false;
  }
}

function projectHand(
  hand: readonly (Card | null)[],
  visible: boolean,
): SlotView[] {
  const view: SlotView[] = [];
  hand.forEach((card, slot) => {
    if (card === null) return; // já jogada: vive na mesa, não na mão
    view.push({ slot, card: visible ? card : null });
  });
  return view;
}

/**
 * @param viewerId `null` para espectadores — nenhuma mão é revelada.
 */
export function projectFor(state: MatchState, viewerId: string | null): MatchView {
  const viraVisible = state.viraRevealed && state.vira !== null;
  const viewerIsActive =
    viewerId !== null && state.players.some((p) => p.id === viewerId);

  const players: PlayerView[] = state.players.map((player, index) => {
    const isYou = player.id === viewerId;
    const visible =
      viewerIsActive && !player.eliminated && canSeeHand(state.mode, isYou);
    return {
      id: player.id,
      name: player.name,
      lives: player.lives,
      eliminated: player.eliminated,
      bid: player.bid,
      tricksWon: player.tricksWon,
      isYou,
      isDealer: index === state.dealerIndex,
      isTurn: index === state.turnIndex && state.phase !== 'ROUND_END',
      hand: projectHand(player.hand, visible),
      cardsInHand: player.hand.filter((card) => card !== null).length,
    };
  });

  const currentPlayer = state.players[state.turnIndex];
  return {
    matchId: state.id,
    phase: state.phase,
    mode: state.mode,
    roundNumber: state.roundNumber,
    cardsThisRound: state.cardsThisRound,
    cardsCap: state.cardsCap,
    direction: state.direction,
    vira: viraVisible ? state.vira : null,
    manilhaRank: viraVisible ? manilhaRank(state.vira as Card) : null,
    currentTrick: state.currentTrick.map((play) => ({ ...play })),
    lastTrick: state.lastTrick
      ? { cards: state.lastTrick.cards.map((c) => ({ ...c })), winnerId: state.lastTrick.winnerId }
      : null,
    lastRoundResults: state.lastRoundResults,
    players,
    yourTurn:
      viewerId !== null &&
      currentPlayer?.id === viewerId &&
      (state.phase === 'BIDDING' || state.phase === 'TRICKS'),
    forbiddenBid:
      viewerId !== null && viewerIsActive ? forbiddenBidFor(state, viewerId) : null,
    winnerId: state.winnerId,
    draw: state.draw,
  };
}
