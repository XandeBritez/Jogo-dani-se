import { Inject, Injectable, Optional } from '@nestjs/common';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Rng } from '../game/cards';
import {
  GameError,
  createMatch,
  forbiddenBidFor,
  placeBid,
  playCard,
  startRound,
} from '../game/engine';
import { projectFor } from '../game/projection';
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/types';
import type { PlayerCredentials, Room, RoomPlayer, RoomView } from './room.types';

/** Token opcional: sobrescreva para tornar a auto-jogada determinística. */
export const GAME_RNG = Symbol('GAME_RNG');

/** Tempo de reflexão de quem está online. */
export const TURN_TIMEOUT_MS = 60_000;

/**
 * Carência de quem caiu: um piscar de wifi não deve custar uma jogada. Se o
 * jogador voltar antes disso, retoma o turno com o relógio cheio.
 */
export const ABSENT_GRACE_MS = 15_000;

/** Quanto o placar fica na tela antes da próxima rodada abrir sozinha. */
export const ROUND_END_MS = 15_000;

export interface TurnTimings {
  /** Prazo de quem está online. */
  turnMs: number;
  /** Prazo de quem caiu. */
  graceMs: number;
  /** Tempo de leitura do placar entre rodadas. */
  roundEndMs: number;
}

/** Token opcional: encurte os prazos para testar o relógio de ponta a ponta. */
export const TURN_TIMINGS = Symbol('TURN_TIMINGS');

/** Alfabeto sem caracteres ambíguos (0/O, 1/I): o código é ditado em voz alta. */
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 5;

function generateRoomCode(): string {
  const bytes = randomBytes(ROOM_CODE_LENGTH);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

function sanitizeName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 20);
  if (clean.length < 2) {
    throw new GameError('INVALID_NAME', 'O nome precisa ter ao menos 2 caracteres');
  }
  return clean;
}

function tokensMatch(expected: string, received: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Estado autoritativo das salas, em memória.
 *
 * O cliente nunca envia o próprio `playerId` nas ações: quem resolve a
 * identidade é o socket, e essa resolução acontece aqui.
 */
@Injectable()
export class RoomService {
  private readonly rooms = new Map<string, Room>();
  /** socketId -> { roomId, playerId }, para desconexão e roteamento. */
  private readonly sockets = new Map<string, { roomId: string; playerId: string }>();

  private readonly rng: Rng;
  /** Relógio do turno por sala. */
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  /** O gateway registra aqui para reemitir quando o relógio age sozinho. */
  private onChange: ((room: Room) => void) | null = null;

  private readonly timings: TurnTimings;

  /** Injetável para deixar a auto-jogada determinística nos testes. */
  constructor(
    @Optional() @Inject(GAME_RNG) rng?: Rng,
    @Optional() @Inject(TURN_TIMINGS) timings?: TurnTimings,
  ) {
    this.rng = rng ?? Math.random;
    this.timings = timings ?? {
      turnMs: TURN_TIMEOUT_MS,
      graceMs: ABSENT_GRACE_MS,
      roundEndMs: ROUND_END_MS,
    };
  }

  /** Chamado pelo gateway: avisa quando o estado muda sem pedido de ninguém. */
  setChangeListener(listener: (room: Room) => void): void {
    this.onChange = listener;
  }

  createRoom(name: string, socketId: string): PlayerCredentials {
    const cleanName = sanitizeName(name);
    // Um socket só pode ocupar um assento: solta o anterior antes de tomar outro.
    this.disconnect(socketId);

    let id = generateRoomCode();
    for (let tries = 0; this.rooms.has(id) && tries < 10; tries++) {
      id = generateRoomCode();
    }
    if (this.rooms.has(id)) {
      throw new GameError('ROOM_CODE_EXHAUSTED', 'Não foi possível gerar um código de sala');
    }

    const host = this.newPlayer(cleanName, socketId, true);
    const room: Room = {
      id,
      status: 'LOBBY',
      players: [host],
      match: null,
      createdAt: Date.now(),
      turnEndsAt: null,
    };
    this.rooms.set(id, room);
    this.sockets.set(socketId, { roomId: id, playerId: host.id });

    return { roomId: id, playerId: host.id, token: host.token };
  }

  joinRoom(roomId: string, name: string, socketId: string): PlayerCredentials {
    const cleanName = sanitizeName(name);
    // Antes de `requireRoom`: soltar o assento pode encerrar a sala anterior.
    this.disconnect(socketId);
    const room = this.requireRoom(roomId);

    if (room.status !== 'LOBBY') {
      throw new GameError('ROOM_IN_GAME', 'A partida já começou nesta sala');
    }
    if (room.players.length >= MAX_PLAYERS) {
      throw new GameError('ROOM_FULL', `A sala comporta no máximo ${MAX_PLAYERS} jogadores`);
    }

    const player = this.newPlayer(cleanName, socketId, false);
    room.players.push(player);
    this.sockets.set(socketId, { roomId: room.id, playerId: player.id });

    return { roomId: room.id, playerId: player.id, token: player.token };
  }

  /** Reconexão: exige o token entregue no create/join. */
  rejoin(
    roomId: string,
    playerId: string,
    token: string,
    socketId: string,
  ): PlayerCredentials {
    this.disconnect(socketId);
    const room = this.requireRoom(roomId);
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !tokensMatch(player.token, token)) {
      throw new GameError('INVALID_CREDENTIALS', 'Credenciais inválidas para esta sala');
    }

    if (player.socketId) this.sockets.delete(player.socketId);
    player.socketId = socketId;
    player.connected = true;
    this.sockets.set(socketId, { roomId: room.id, playerId: player.id });
    // Voltou dentro da carência: recomeça o turno com o relógio cheio.
    this.rescheduleIfOnTurn(room, player.id);

    return { roomId: room.id, playerId: player.id, token: player.token };
  }

  /** No lobby o jogador sai de vez; em partida ele fica marcado como ausente. */
  disconnect(socketId: string): { roomId: string; playerId: string } | null {
    const link = this.sockets.get(socketId);
    if (!link) return null;
    this.sockets.delete(socketId);

    const room = this.rooms.get(link.roomId);
    if (!room) return null;

    const player = room.players.find((p) => p.id === link.playerId);
    if (!player || player.socketId !== socketId) return link;

    player.socketId = null;
    player.connected = false;

    if (room.status === 'LOBBY') {
      room.players = room.players.filter((p) => p.id !== player.id);
      if (room.players.length === 0) {
        this.clearTimer(room.id);
        this.rooms.delete(room.id);
        return link;
      }
    }

    // Em partida o jogador continua na mesa, mas o comando de host precisa
    // migrar: senão ninguém consegue avançar a rodada se o host fechar a aba.
    if (player.isHost) this.passHostToConnected(room, player.id);
    this.syncStatus(room);
    // Quem caiu e está na vez passa a valer a carência, não o prazo cheio.
    this.rescheduleIfOnTurn(room, player.id);
    return link;
  }

  private passHostToConnected(room: Room, leavingId: string): void {
    const successor = room.players.find((p) => p.id !== leavingId && p.connected);
    if (!successor) return; // ninguém online: o host volta a comandar ao reconectar
    for (const p of room.players) p.isHost = false;
    successor.isHost = true;
  }

  startMatch(roomId: string, playerId: string, seed?: number): Room {
    const room = this.requireRoom(roomId);
    this.requireHost(room, playerId);
    if (room.status !== 'LOBBY') {
      throw new GameError('ROOM_IN_GAME', 'A partida já começou');
    }
    if (room.players.length < MIN_PLAYERS) {
      throw new GameError('NOT_ENOUGH_PLAYERS', `São necessários ao menos ${MIN_PLAYERS} jogadores`);
    }

    const match = createMatch(
      room.id,
      room.players.map((p) => ({ id: p.id, name: p.name })),
      { seed: seed ?? Math.floor(Math.random() * 2 ** 31) },
    );
    room.match = startRound(match);
    room.status = 'IN_GAME';
    this.syncStatus(room);
    this.scheduleTurn(room);
    return room;
  }

  bid(roomId: string, playerId: string, value: number): Room {
    const room = this.requireRoom(roomId);
    room.match = placeBid(this.requireMatch(room), playerId, value);
    this.syncStatus(room);
    this.scheduleTurn(room);
    return room;
  }

  play(roomId: string, playerId: string, slot: number): Room {
    const room = this.requireRoom(roomId);
    room.match = playCard(this.requireMatch(room), playerId, slot);
    this.syncStatus(room);
    this.scheduleTurn(room);
    return room;
  }

  /** Avança para a próxima rodada depois do placar. Só o host. */
  nextRound(roomId: string, playerId: string): Room {
    const room = this.requireRoom(roomId);
    this.requireHost(room, playerId);
    const match = this.requireMatch(room);
    if (match.phase !== 'ROUND_END') {
      throw new GameError('ROUND_IN_PROGRESS', 'A rodada atual ainda não terminou');
    }
    room.match = startRound(match);
    this.syncStatus(room);
    this.scheduleTurn(room);
    return room;
  }

  getRoom(roomId: string): Room {
    return this.requireRoom(roomId);
  }

  findRoomBySocket(socketId: string): { roomId: string; playerId: string } | null {
    return this.sockets.get(socketId) ?? null;
  }

  /** Sockets conectados da sala, para o gateway emitir uma projeção por destinatário. */
  recipients(room: Room): { socketId: string; playerId: string }[] {
    return room.players
      .filter((p): p is RoomPlayer & { socketId: string } => p.socketId !== null)
      .map((p) => ({ socketId: p.socketId, playerId: p.id }));
  }

  viewFor(room: Room, playerId: string | null): RoomView {
    const you = room.players.find((p) => p.id === playerId) ?? null;
    return {
      roomId: room.id,
      status: room.status,
      you: you
        ? { id: you.id, name: you.name, isHost: you.isHost }
        : { id: '', name: '', isHost: false },
      seats: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        connected: p.connected,
        isHost: p.isHost,
      })),
      match: room.match ? projectFor(room.match, playerId) : null,
      canStart:
        room.status === 'LOBBY' &&
        room.players.length >= MIN_PLAYERS &&
        (you?.isHost ?? false),
      turnEndsAt: room.turnEndsAt,
    };
  }

  private newPlayer(name: string, socketId: string, isHost: boolean): RoomPlayer {
    return {
      id: randomUUID(),
      name,
      token: randomBytes(24).toString('hex'),
      socketId,
      connected: true,
      isHost,
    };
  }

  private syncStatus(room: Room): void {
    if (room.match?.phase === 'MATCH_END') room.status = 'FINISHED';
  }

  /**
   * Arma o relógio do turno. Ninguém trava a mesa: estourado o prazo, o
   * servidor joga aleatoriamente pelo jogador da vez.
   *
   * Quem está online tem tempo de pensar; quem caiu tem só a carência, o
   * bastante para um piscar de rede.
   */
  private scheduleTurn(room: Room): void {
    this.clearTimer(room.id);

    const match = room.match;
    if (!match) {
      room.turnEndsAt = null;
      return;
    }

    // No placar o relógio também corre: um anfitrião que não clica não pode
    // deixar a mesa parada para sempre.
    if (match.phase === 'ROUND_END') {
      this.armTimer(room, this.timings.roundEndMs, () => this.autoNextRound(room));
      return;
    }

    if (match.phase !== 'BIDDING' && match.phase !== 'TRICKS') {
      room.turnEndsAt = null;
      return;
    }

    const turn = match.players[match.turnIndex];
    const seat = room.players.find((p) => p.id === turn.id);
    const prazo = seat?.connected ? this.timings.turnMs : this.timings.graceMs;
    this.armTimer(room, prazo, () => this.autoPlayTurn(room));
  }

  private armTimer(room: Room, prazo: number, acao: () => void): void {
    room.turnEndsAt = Date.now() + prazo;
    const timer = setTimeout(() => {
      this.timers.delete(room.id);
      acao();
    }, prazo);
    // Um relógio de mesa não deve segurar o processo de pé.
    timer.unref?.();
    this.timers.set(room.id, timer);
  }

  /**
   * Re-arma o relógio só quando quem entrou ou saiu é o jogador da vez. Sem
   * isso, um wifi instável de qualquer um na mesa daria tempo infinito a quem
   * está jogando.
   */
  private rescheduleIfOnTurn(room: Room, playerId: string): void {
    const match = room.match;
    if (!match) return;
    if (match.phase !== 'BIDDING' && match.phase !== 'TRICKS') return;
    if (match.players[match.turnIndex]?.id !== playerId) return;
    this.scheduleTurn(room);
  }

  /** Abre a próxima rodada sozinho quando o placar fica parado tempo demais. */
  private autoNextRound(room: Room): void {
    if (room.match?.phase !== 'ROUND_END') return;
    try {
      room.match = startRound(room.match);
      this.syncStatus(room);
      this.scheduleTurn(room);
      this.onChange?.(room);
    } catch {
      // Partida encerrada entre o agendamento e o disparo: nada a fazer.
      room.turnEndsAt = null;
    }
  }

  /** Uma jogada aleatória pelo jogador da vez, quando o relógio estoura. */
  private autoPlayTurn(room: Room): void {
    const match = room.match;
    if (!match || (match.phase !== 'BIDDING' && match.phase !== 'TRICKS')) return;

    const turn = match.players[match.turnIndex];
    try {
      room.match =
        match.phase === 'BIDDING'
          ? placeBid(match, turn.id, this.randomBid(room))
          : playCard(match, turn.id, this.randomSlot(room));
    } catch {
      // Roda fora de qualquer requisição: um erro aqui derrubaria o processo
      // inteiro e junto com ele todas as outras mesas.
      room.turnEndsAt = null;
      return;
    }

    this.syncStatus(room);
    this.scheduleTurn(room);
    this.onChange?.(room);
  }

  private clearTimer(roomId: string): void {
    const timer = this.timers.get(roomId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(roomId);
    }
  }

  private pick<T>(options: readonly T[]): T {
    return options[Math.floor(this.rng() * options.length)];
  }

  private randomBid(room: Room): number {
    const match = this.requireMatch(room);
    const player = match.players[match.turnIndex];
    const forbidden = forbiddenBidFor(match, player.id);
    const options = Array.from({ length: match.cardsThisRound + 1 }, (_, i) => i).filter(
      (bid) => bid !== forbidden,
    );
    return this.pick(options);
  }

  private randomSlot(room: Room): number {
    const match = this.requireMatch(room);
    const player = match.players[match.turnIndex];
    const slots = player.hand
      .map((card, slot) => (card === null ? -1 : slot))
      .filter((slot) => slot >= 0);
    return this.pick(slots);
  }

  private requireRoom(roomId: string): Room {
    const room = this.rooms.get(roomId?.toUpperCase?.() ?? roomId);
    if (!room) throw new GameError('ROOM_NOT_FOUND', 'Sala não encontrada');
    return room;
  }

  private requireMatch(room: Room) {
    if (!room.match) throw new GameError('MATCH_NOT_STARTED', 'A partida ainda não começou');
    return room.match;
  }

  private requireHost(room: Room, playerId: string): void {
    const player = room.players.find((p) => p.id === playerId);
    if (!player?.isHost) {
      throw new GameError('NOT_HOST', 'Apenas o anfitrião pode fazer isso');
    }
  }
}
