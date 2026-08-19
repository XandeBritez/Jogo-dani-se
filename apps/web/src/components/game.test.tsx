/**
 * Testes de renderização contra o contrato do servidor.
 *
 * O ponto central: a interface decide o que mostrar por `card === null`, nunca
 * pelo modo da rodada. Assim uma falha de projeção vira carta em branco, e
 * jamais uma carta errada revelada.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Card, MatchView, PlayerView, RoomView } from '@/lib/types';
import { Game } from './Game';
import { Lobby } from './Lobby';

const carta = (rank: Card['rank'], suit: Card['suit']): Card => ({ rank, suit });

function player(over: Partial<PlayerView> & { id: string; name: string }): PlayerView {
  return {
    lives: 5,
    eliminated: false,
    bid: null,
    tricksWon: 0,
    isYou: false,
    isDealer: false,
    isTurn: false,
    hand: [],
    cardsInHand: 0,
    ...over,
  };
}

function match(over: Partial<MatchView> = {}): MatchView {
  return {
    matchId: 'ABCDE',
    phase: 'TRICKS',
    mode: 'OPEN',
    roundNumber: 3,
    cardsThisRound: 3,
    cardsCap: 9,
    direction: 'up',
    vira: carta('7', 'diamonds'),
    manilhaRank: 'Q',
    currentTrick: [],
    lastTrick: null,
    lastRoundResults: null,
    players: [],
    yourTurn: false,
    forbiddenBid: null,
    winnerId: null,
    draw: false,
    ...over,
  };
}

function room(m: MatchView, over: Partial<RoomView> = {}): RoomView {
  return {
    roomId: 'ABCDE',
    status: 'IN_GAME',
    you: { id: 'p0', name: 'Você', isHost: true },
    seats: m.players.map((p) => ({
      id: p.id,
      name: p.name,
      connected: true,
      isHost: p.id === 'p0',
    })),
    match: m,
    canStart: false,
    turnEndsAt: null,
    ...over,
  };
}

const noop = () => {};

describe('mesa', () => {
  it('mostra o verso da própria carta e a face das alheias no poker indiano', () => {
    const m = match({
      mode: 'INDIAN',
      cardsThisRound: 1,
      players: [
        player({ id: 'p0', name: 'Você', isYou: true, hand: [{ slot: 0, card: null }] }),
        player({
          id: 'p1',
          name: 'Ana',
          hand: [{ slot: 0, card: carta('3', 'clubs') }],
        }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />);

    // A carta da Ana está na mesa para eu ver.
    const daAna = screen.getByAltText('3 de ♣') as HTMLImageElement;
    expect(daAna.getAttribute('src')).toBe('/cartas/3C.svg');

    // A minha continua verso: nenhuma arte chegou dentro da minha mão.
    const minhaMao = screen.getByLabelText(/você não sabe qual é/i);
    expect(minhaMao.querySelectorAll('img')).toHaveLength(0);
  });

  it('mostra a própria mão nas rodadas abertas', () => {
    const m = match({
      players: [
        player({
          id: 'p0',
          name: 'Você',
          isYou: true,
          hand: [
            { slot: 0, card: carta('K', 'spades') },
            { slot: 1, card: carta('Q', 'hearts') },
          ],
        }),
        player({ id: 'p1', name: 'Ana', hand: [{ slot: 0, card: null }] }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />);

    expect(screen.getByLabelText('Jogar K de ♠')).toBeTruthy();
    // Q é a manilha desta rodada.
    expect(screen.getByText('MANILHA')).toBeTruthy();
  });

  it('envia o slot, não a carta, ao jogar', () => {
    const onPlay = vi.fn();
    const m = match({
      yourTurn: true,
      players: [
        player({
          id: 'p0',
          name: 'Você',
          isYou: true,
          isTurn: true,
          hand: [
            { slot: 0, card: carta('4', 'clubs') },
            { slot: 1, card: carta('A', 'hearts') },
          ],
        }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={onPlay} onNext={noop} onLeave={noop} />);
    fireEvent.click(screen.getByLabelText('Jogar A de ♥'));

    expect(onPlay).toHaveBeenCalledWith(1);
  });

  it('não deixa jogar fora da vez', () => {
    const onPlay = vi.fn();
    const m = match({
      yourTurn: false,
      players: [
        player({
          id: 'p0',
          name: 'Você',
          isYou: true,
          hand: [{ slot: 0, card: carta('4', 'clubs') }],
        }),
        player({ id: 'p1', name: 'Ana', isTurn: true, hand: [{ slot: 0, card: null }] }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={onPlay} onNext={noop} onLeave={noop} />);
    fireEvent.click(screen.getByLabelText('Jogar 4 de ♣'));

    expect(onPlay).not.toHaveBeenCalled();
    expect(screen.getByText(/Vez de Ana/)).toBeTruthy();
  });

  it('esconde o vira na rodada cega', () => {
    const m = match({
      mode: 'BLIND',
      phase: 'BIDDING',
      vira: null,
      manilhaRank: null,
      cardsThisRound: 4,
      players: [
        player({
          id: 'p0',
          name: 'Você',
          isYou: true,
          hand: [{ slot: 0, card: null }],
        }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />);

    expect(screen.getByText(/Ninguém vê nada, nem o vira/)).toBeTruthy();
    expect(screen.queryByText('MANILHA')).toBeNull();
  });
});

describe('quem está na vez', () => {
  it('mostra o nome de cada adversário na mesa', () => {
    const m = match({
      players: [
        player({ id: 'p0', name: 'Você', isYou: true, hand: [] }),
        player({ id: 'p1', name: 'Ana', hand: [{ slot: 0, card: null }] }),
        player({ id: 'p2', name: 'Bruno', hand: [{ slot: 0, card: null }] }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />);

    // O nome aparece na mesa e de novo na coluna lateral, com as vidas.
    expect(screen.getAllByText('Ana').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bruno').length).toBeGreaterThan(0);
  });

  it('lista você primeiro na coluna, com as vidas de todos', () => {
    const m = match({
      players: [
        player({ id: 'p1', name: 'Ana', lives: 3, hand: [] }),
        player({ id: 'p0', name: 'Você', isYou: true, lives: 5, hand: [] }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />);

    const vidas = screen.getAllByRole('img', { name: /vidas/ });
    expect(vidas[0].getAttribute('aria-label')).toBe('5 de 10 vidas');
    expect(vidas[1].getAttribute('aria-label')).toBe('3 de 10 vidas');
  });

  it('aponta a seta para o adversário da vez, e só para ele', () => {
    const m = match({
      players: [
        player({ id: 'p0', name: 'Você', isYou: true, hand: [] }),
        player({ id: 'p1', name: 'Ana', isTurn: true, hand: [{ slot: 0, card: null }] }),
        player({ id: 'p2', name: 'Bruno', hand: [{ slot: 0, card: null }] }),
      ],
    });

    const { container } = render(
      <Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />,
    );

    const naVez = container.querySelectorAll('.na-vez');
    expect(naVez).toHaveLength(1);
    expect(naVez[0].textContent).toContain('Ana');
  });

  it('não aponta para quem já saiu da mesa', () => {
    const m = match({
      players: [
        player({ id: 'p0', name: 'Você', isYou: true, hand: [] }),
        player({
          id: 'p1',
          name: 'Ana',
          isTurn: true,
          eliminated: true,
          lives: 0,
          hand: [],
        }),
      ],
    });

    const { container } = render(
      <Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />,
    );

    // A cadeira fica marcada, mas sem a seta chamando para jogar.
    expect(container.querySelectorAll('[style*="border-top"]')).toHaveLength(0);
  });
});

describe('relógio do turno', () => {
  it('mostra os segundos que faltam antes do servidor jogar sozinho', () => {
    const m = match({
      players: [player({ id: 'p0', name: 'Você', isYou: true, isTurn: true, hand: [] })],
    });

    render(
      <Game
        room={room(m, { turnEndsAt: Date.now() + 42_000 })}
        onBid={noop}
        onPlay={noop}
        onNext={noop}
        onLeave={noop}
      />,
    );

    expect(screen.getByText('42s')).toBeTruthy();
  });

  it('some quando o relógio está parado', () => {
    const m = match({
      phase: 'ROUND_END',
      lastRoundResults: [],
      players: [player({ id: 'p0', name: 'Você', isYou: true, hand: [] })],
    });

    render(
      <Game
        room={room(m, { turnEndsAt: null })}
        onBid={noop}
        onPlay={noop}
        onNext={noop}
        onLeave={noop}
      />,
    );

    expect(screen.queryByText(/^\d+s$/)).toBeNull();
  });
});

describe('palpites', () => {
  it('desabilita o palpite proibido pelo gancho', () => {
    const onBid = vi.fn();
    const m = match({
      phase: 'BIDDING',
      yourTurn: true,
      forbiddenBid: 2,
      cardsThisRound: 3,
      players: [
        player({
          id: 'p0',
          name: 'Você',
          isYou: true,
          isTurn: true,
          isDealer: true,
          hand: [{ slot: 0, card: carta('4', 'clubs') }],
        }),
      ],
    });

    render(<Game room={room(m)} onBid={onBid} onPlay={noop} onNext={noop} onLeave={noop} />);

    const proibido = screen.getByRole('button', { name: '2' }) as HTMLButtonElement;
    expect(proibido.disabled).toBe(true);
    fireEvent.click(proibido);
    expect(onBid).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(onBid).toHaveBeenCalledWith(3);
  });
});

describe('placar', () => {
  it('mostra perdas e oferece a próxima rodada ao anfitrião', () => {
    const onNext = vi.fn();
    const m = match({
      phase: 'ROUND_END',
      lastRoundResults: [
        {
          playerId: 'p0',
          bid: 2,
          tricksWon: 2,
          livesLost: 0,
          livesRemaining: 5,
          eliminated: false,
        },
        {
          playerId: 'p1',
          bid: 0,
          tricksWon: 1,
          livesLost: 1,
          livesRemaining: 4,
          eliminated: false,
        },
      ],
      players: [
        player({ id: 'p0', name: 'Você', isYou: true }),
        player({ id: 'p1', name: 'Ana' }),
      ],
    });

    render(<Game room={room(m)} onBid={noop} onPlay={noop} onNext={onNext} onLeave={noop} />);

    expect(screen.getByText('cravou')).toBeTruthy();
    expect(screen.getByText('−1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Próxima rodada/ }));
    expect(onNext).toHaveBeenCalled();
  });

  it('avisa que a rodada seguinte começa sozinha, com o tempo à vista', () => {
    const m = match({
      phase: 'ROUND_END',
      lastRoundResults: [],
      players: [player({ id: 'p0', name: 'Você', isYou: true })],
    });

    render(
      <Game
        room={room(m, { turnEndsAt: Date.now() + 15_000, you: { id: 'p0', name: 'Você', isHost: false } })}
        onBid={noop}
        onPlay={noop}
        onNext={noop}
        onLeave={noop}
      />,
    );

    expect(screen.getByText(/começa sozinha/)).toBeTruthy();
    expect(screen.getByText('15s')).toBeTruthy();
  });

  it('anuncia o vencedor e oferece saída no fim da partida', () => {
    const onLeave = vi.fn();
    const m = match({
      phase: 'MATCH_END',
      winnerId: 'p1',
      lastRoundResults: [],
      players: [
        player({ id: 'p0', name: 'Você', isYou: true, lives: 0, eliminated: true }),
        player({ id: 'p1', name: 'Ana', lives: 2 }),
      ],
    });

    render(
      <Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={onLeave} />,
    );

    expect(screen.getByText('Ana venceu')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Próxima rodada/ })).toBeNull();

    // Partida encerrada precisa ter porta de saída, senão a tela congela.
    fireEvent.click(screen.getByRole('button', { name: /Jogar de novo/ }));
    expect(onLeave).toHaveBeenCalled();
  });

  it('deixa sair no meio da partida', () => {
    const onLeave = vi.fn();
    const m = match({
      players: [player({ id: 'p0', name: 'Você', isYou: true, hand: [] })],
    });

    render(
      <Game room={room(m)} onBid={noop} onPlay={noop} onNext={noop} onLeave={onLeave} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'sair' }));
    expect(onLeave).toHaveBeenCalled();
  });
});

describe('lobby', () => {
  it('mostra o código e libera o começo só para o anfitrião', () => {
    const onStart = vi.fn();
    const base: RoomView = {
      roomId: 'K7M2P',
      status: 'LOBBY',
      you: { id: 'p0', name: 'Você', isHost: true },
      seats: [
        { id: 'p0', name: 'Você', connected: true, isHost: true },
        { id: 'p1', name: 'Ana', connected: true, isHost: false },
      ],
      match: null,
      canStart: true,
      turnEndsAt: null,
    };

    const { rerender } = render(<Lobby room={base} onStart={onStart} onLeave={noop} />);
    expect(screen.getByText('K7M2P')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Começar a partida/ }));
    expect(onStart).toHaveBeenCalled();

    rerender(
      <Lobby
        room={{ ...base, you: { ...base.you, isHost: false }, canStart: false }}
        onStart={onStart}
        onLeave={noop}
      />,
    );
    expect(screen.queryByRole('button', { name: /Começar a partida/ })).toBeNull();
    expect(screen.getByText(/O anfitrião começa/)).toBeTruthy();
  });

  it('marca quem caiu da mesa', () => {
    const m = match({
      players: [
        player({ id: 'p0', name: 'Você', isYou: true, hand: [] }),
        player({ id: 'p1', name: 'Ana', hand: [{ slot: 0, card: null }] }),
      ],
    });
    const r = room(m);
    r.seats = r.seats.map((s) => (s.id === 'p1' ? { ...s, connected: false } : s));

    render(<Game room={r} onBid={noop} onPlay={noop} onNext={noop} onLeave={noop} />);

    expect(screen.getByTitle(/a mesa joga por ele/i)).toBeTruthy();
  });
});
