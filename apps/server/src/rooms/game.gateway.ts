import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { GameError } from '../game/engine';
import {
  BidDto,
  CreateRoomDto,
  JoinRoomDto,
  PlayCardDto,
  RejoinRoomDto,
  validateDto,
} from './dto';
import { RoomService } from './room.service';
import type { PlayerCredentials, Room } from './room.types';

type Ack<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

function fail(error: unknown): Ack<never> {
  if (error instanceof GameError) {
    return { ok: false, code: error.code, message: error.message };
  }
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro interno' };
}

@WebSocketGateway({
  cors: { origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000' },
})
export class GameGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  private readonly logger = new Logger(GameGateway.name);

  constructor(private readonly rooms: RoomService) {
    // O relógio do turno muda o estado sem ninguém pedir: reemita quando isso
    // acontecer, senão a mesa só descobre a jogada no próximo evento.
    this.rooms.setChangeListener((room) => this.broadcast(room));
  }

  @SubscribeMessage('room:create')
  createRoom(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: unknown,
  ): Ack<PlayerCredentials> {
    try {
      const dto = validateDto(CreateRoomDto, body);
      const creds = this.rooms.createRoom(dto.name, socket.id);
      this.broadcast(this.rooms.getRoom(creds.roomId));
      return { ok: true, data: creds };
    } catch (error) {
      return fail(error);
    }
  }

  @SubscribeMessage('room:join')
  joinRoom(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: unknown,
  ): Ack<PlayerCredentials> {
    try {
      const dto = validateDto(JoinRoomDto, body);
      const creds = this.rooms.joinRoom(dto.roomId.toUpperCase(), dto.name, socket.id);
      this.broadcast(this.rooms.getRoom(creds.roomId));
      return { ok: true, data: creds };
    } catch (error) {
      return fail(error);
    }
  }

  @SubscribeMessage('room:rejoin')
  rejoinRoom(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: unknown,
  ): Ack<PlayerCredentials> {
    try {
      const dto = validateDto(RejoinRoomDto, body);
      const creds = this.rooms.rejoin(
        dto.roomId.toUpperCase(),
        dto.playerId,
        dto.token,
        socket.id,
      );
      this.broadcast(this.rooms.getRoom(creds.roomId));
      return { ok: true, data: creds };
    } catch (error) {
      return fail(error);
    }
  }

  @SubscribeMessage('game:start')
  startMatch(@ConnectedSocket() socket: Socket): Ack<null> {
    return this.act(socket, (roomId, playerId) => this.rooms.startMatch(roomId, playerId));
  }

  @SubscribeMessage('game:bid')
  bid(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Ack<null> {
    return this.act(socket, (roomId, playerId) => {
      const dto = validateDto(BidDto, body);
      return this.rooms.bid(roomId, playerId, dto.bid);
    });
  }

  @SubscribeMessage('game:play')
  play(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Ack<null> {
    return this.act(socket, (roomId, playerId) => {
      const dto = validateDto(PlayCardDto, body);
      return this.rooms.play(roomId, playerId, dto.slot);
    });
  }

  @SubscribeMessage('game:next')
  nextRound(@ConnectedSocket() socket: Socket): Ack<null> {
    return this.act(socket, (roomId, playerId) => this.rooms.nextRound(roomId, playerId));
  }

  handleDisconnect(socket: Socket): void {
    const link = this.rooms.disconnect(socket.id);
    if (!link) return;
    try {
      this.broadcast(this.rooms.getRoom(link.roomId));
    } catch {
      // Sala encerrada quando o último jogador saiu do lobby.
    }
  }

  /**
   * A identidade vem do socket, nunca do payload: assim um cliente não pode
   * agir em nome de outro jogador.
   */
  private act(socket: Socket, action: (roomId: string, playerId: string) => Room): Ack<null> {
    try {
      const link = this.rooms.findRoomBySocket(socket.id);
      if (!link) {
        throw new GameError('NOT_IN_ROOM', 'Este socket não está em nenhuma sala');
      }
      const room = action(link.roomId, link.playerId);
      this.broadcast(room);
      return { ok: true, data: null };
    } catch (error) {
      return fail(error);
    }
  }

  /**
   * Uma projeção por socket. Nunca use `server.to(room).emit(...)`: isso
   * enviaria as cartas ocultas de todo mundo para todo mundo.
   */
  private broadcast(room: Room): void {
    for (const { socketId, playerId } of this.rooms.recipients(room)) {
      this.server.to(socketId).emit('room:state', this.rooms.viewFor(room, playerId));
    }
  }
}
