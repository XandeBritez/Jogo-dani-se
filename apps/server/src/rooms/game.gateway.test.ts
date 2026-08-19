/**
 * Teste de ponta a ponta do gateway, com sockets reais.
 *
 * O alvo principal é o broadcast: se algum dia alguém trocar a projeção por
 * socket por um `server.to(room).emit(...)`, os testes de vazamento daqui
 * quebram.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { Socket, io } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { MatchView } from '../game/projection';
import type { PlayerCredentials, RoomView } from './room.types';
import { TURN_TIMINGS } from './room.service';
import { RoomsModule } from './rooms.module';

type Ack<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

interface Client {
  socket: Socket;
  creds: PlayerCredentials;
  /** Última projeção recebida por este socket. */
  state: RoomView | null;
}

function emit<T>(socket: Socket, event: string, payload?: unknown): Promise<Ack<T>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout em ${event}`)), 4000);
    socket.emit(event, payload ?? {}, (ack: Ack<T>) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

function unwrap<T>(ack: Ack<T>): T {
  if (!ack.ok) throw new Error(`${ack.code}: ${ack.message}`);
  return ack.data;
}

/** Espera o próximo `room:state` de cada cliente listado. */
function nextStates(clients: Client[]): Promise<void> {
  return Promise.all(
    clients.map(
      (client) =>
        new Promise<void>((resolve) => {
          client.socket.once('room:state', () => resolve());
        }),
    ),
  ).then(() => undefined);
}

describe('GameGateway (e2e)', () => {
  let app: INestApplication;
  let url: string;
  const clients: Client[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [RoomsModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    await app.listen(0);

    const server = app.getHttpServer();
    const { port } = server.address() as AddressInfo;
    url = `http://localhost:${port}`;
  });

  afterAll(async () => {
    for (const client of clients) client.socket.disconnect();
    await app?.close();
  });

  async function connect(): Promise<Client> {
    const socket = io(url, { transports: ['websocket'], forceNew: true });
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    const client: Client = { socket, creds: null as unknown as PlayerCredentials, state: null };
    socket.on('room:state', (state: RoomView) => {
      client.state = state;
    });
    clients.push(client);
    return client;
  }

  it('cria sala, entra e joga uma rodada inteira sem vazar cartas', async () => {
    const host = await connect();
    host.creds = unwrap(await emit<PlayerCredentials>(host.socket, 'room:create', { name: 'Host' }));
    expect(host.creds.roomId).toMatch(/^[A-Z2-9]{5}$/);

    const guests: Client[] = [];
    for (const name of ['Ana', 'Bruno']) {
      const guest = await connect();
      guest.creds = unwrap(
        await emit<PlayerCredentials>(guest.socket, 'room:join', {
          roomId: host.creds.roomId,
          name,
        }),
      );
      guests.push(guest);
    }
    const mesa = [host, ...guests];

    // Todos veem os três assentos antes de começar.
    await new Promise((r) => setTimeout(r, 100));
    for (const client of mesa) {
      expect(client.state?.seats).toHaveLength(3);
      expect(client.state?.status).toBe('LOBBY');
    }

    const started = nextStates(mesa);
    unwrap(await emit(host.socket, 'game:start'));
    await started;

    for (const client of mesa) {
      expect(client.state?.status).toBe('IN_GAME');
      expect(client.state?.match?.cardsThisRound).toBe(1);
    }

    // Rodada de 1 carta: ninguém vê a própria mão, todos veem as alheias.
    for (const client of mesa) {
      const match = client.state!.match as MatchView;
      for (const player of match.players) {
        const cartaVisivel = player.hand[0]?.card ?? null;
        if (player.id === client.creds.playerId) {
          expect(cartaVisivel).toBeNull();
        } else {
          expect(cartaVisivel).not.toBeNull();
        }
      }
    }

    // Palpites e vazas, sempre pelo cliente da vez.
    const clientOf = (playerId: string) =>
      mesa.find((c) => c.creds.playerId === playerId)!;

    for (let i = 0; i < 20; i++) {
      const match = host.state!.match as MatchView;
      if (match.phase === 'ROUND_END' || match.phase === 'MATCH_END') break;

      const daVez = match.players.find((p) => p.isTurn)!;
      const client = clientOf(daVez.id);
      const view = client.state!.match as MatchView;
      const wait = nextStates(mesa);

      if (view.phase === 'BIDDING') {
        const bid = view.forbiddenBid === 0 ? 1 : 0;
        unwrap(await emit(client.socket, 'game:bid', { bid }));
      } else {
        const slot = view.players.find((p) => p.isYou)!.hand[0].slot;
        unwrap(await emit(client.socket, 'game:play', { slot }));
      }
      await wait;
    }

    for (const client of mesa) {
      const match = client.state!.match as MatchView;
      expect(match.phase).toBe('ROUND_END');
      expect(match.lastRoundResults).toHaveLength(3);
      // A carta jogada é pública; nenhuma mão sobrou escondida na projeção.
      expect(match.players.every((p) => p.cardsInHand === 0)).toBe(true);
    }
  });

  it('rejeita ação fora da vez, de não-host e com payload inválido', async () => {
    const host = await connect();
    host.creds = unwrap(await emit<PlayerCredentials>(host.socket, 'room:create', { name: 'Host2' }));
    const guest = await connect();
    guest.creds = unwrap(
      await emit<PlayerCredentials>(guest.socket, 'room:join', {
        roomId: host.creds.roomId,
        name: 'Convidado',
      }),
    );

    const naoHost = await emit(guest.socket, 'game:start');
    expect(naoHost.ok).toBe(false);
    expect(naoHost).toMatchObject({ code: 'NOT_HOST' });

    unwrap(await emit(host.socket, 'game:start'));

    const payloadRuim = await emit(host.socket, 'game:bid', { bid: 'muito' });
    expect(payloadRuim).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });

    const match = host.state!.match as MatchView;
    const foraDaVez = mesaForaDaVez(match, [host, guest]);
    if (foraDaVez) {
      const recusado = await emit(foraDaVez.socket, 'game:bid', { bid: 0 });
      expect(recusado).toMatchObject({ ok: false, code: 'OUT_OF_TURN' });
    }
  });

  it('joga sozinho quando o relógio estoura e avisa a mesa', async () => {
    // Servidor próprio, com prazos curtos: o relógio real leva 60s.
    const rapido = await Test.createTestingModule({ imports: [RoomsModule] })
      .overrideProvider(TURN_TIMINGS)
      .useValue({ turnMs: 250, graceMs: 100 })
      .compile();
    const appRapido = rapido.createNestApplication();
    await appRapido.init();
    await appRapido.listen(0);
    const porta = (appRapido.getHttpServer().address() as AddressInfo).port;
    const urlRapida = `http://localhost:${porta}`;

    const abre = async () => {
      const socket = io(urlRapida, { transports: ['websocket'], forceNew: true });
      await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
      const client: Client = {
        socket,
        creds: null as unknown as PlayerCredentials,
        state: null,
      };
      socket.on('room:state', (state: RoomView) => {
        client.state = state;
      });
      return client;
    };

    try {
      const host = await abre();
      host.creds = unwrap(
        await emit<PlayerCredentials>(host.socket, 'room:create', { name: 'Dono' }),
      );
      const guest = await abre();
      guest.creds = unwrap(
        await emit<PlayerCredentials>(guest.socket, 'room:join', {
          roomId: host.creds.roomId,
          name: 'Parceiro',
        }),
      );
      unwrap(await emit(host.socket, 'game:start'));

      expect(host.state?.turnEndsAt).not.toBeNull();
      const semPalpite = host.state!.match!.players.every((p) => p.bid === null);
      expect(semPalpite).toBe(true);

      // Ninguém joga: o relógio estoura e o servidor age, reemitindo para todos.
      await new Promise((r) => setTimeout(r, 600));

      expect(host.state!.match!.players.some((p) => p.bid !== null)).toBe(true);
      expect(guest.state!.match!.players.some((p) => p.bid !== null)).toBe(true);

      host.socket.disconnect();
      guest.socket.disconnect();
    } finally {
      await appRapido.close();
    }
  });

  it('recusa comandos de socket que não está em sala nenhuma', async () => {
    const avulso = await connect();
    const ack = await emit(avulso.socket, 'game:start');
    expect(ack).toMatchObject({ ok: false, code: 'NOT_IN_ROOM' });
  });

  it('recusa entrar em sala inexistente e com nome curto', async () => {
    const client = await connect();
    expect(await emit(client.socket, 'room:join', { roomId: 'ZZZZZ', name: 'Ana' })).toMatchObject({
      ok: false,
      code: 'ROOM_NOT_FOUND',
    });
    expect(await emit(client.socket, 'room:create', { name: 'A' })).toMatchObject({
      ok: false,
      code: 'VALIDATION_FAILED',
    });
  });

  it('reconecta com o token e volta a receber o estado', async () => {
    const host = await connect();
    host.creds = unwrap(await emit<PlayerCredentials>(host.socket, 'room:create', { name: 'Host3' }));
    const guest = await connect();
    guest.creds = unwrap(
      await emit<PlayerCredentials>(guest.socket, 'room:join', {
        roomId: host.creds.roomId,
        name: 'Volta',
      }),
    );
    unwrap(await emit(host.socket, 'game:start'));

    guest.socket.disconnect();
    await new Promise((r) => setTimeout(r, 150));

    const novo = await connect();
    const tokenErrado = await emit(novo.socket, 'room:rejoin', {
      roomId: host.creds.roomId,
      playerId: guest.creds.playerId,
      token: 'f'.repeat(48),
    });
    expect(tokenErrado).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });

    unwrap(
      await emit(novo.socket, 'room:rejoin', {
        roomId: host.creds.roomId,
        playerId: guest.creds.playerId,
        token: guest.creds.token,
      }),
    );
    await new Promise((r) => setTimeout(r, 150));

    expect(novo.state?.you.id).toBe(guest.creds.playerId);
    expect(novo.state?.match).not.toBeNull();
  });
});

function mesaForaDaVez(match: MatchView, clients: Client[]): Client | null {
  const daVez = match.players.find((p) => p.isTurn);
  return clients.find((c) => c.creds.playerId !== daVez?.id) ?? null;
}
