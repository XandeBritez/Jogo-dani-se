import type {
  PlayerCredentials,
  RoomStatus,
  RoomView,
} from '@fodinha/contract';
import type { MatchState } from '../game/types';

export type { PlayerCredentials, RoomStatus, RoomView };

export interface RoomPlayer {
  id: string;
  name: string;
  /** Segredo entregue só ao dono; exigido para reconectar. */
  token: string;
  socketId: string | null;
  connected: boolean;
  isHost: boolean;
}

export interface Room {
  id: string;
  status: RoomStatus;
  players: RoomPlayer[];
  match: MatchState | null;
  createdAt: number;
  /** Quando o relógio do turno atual estoura (epoch ms). */
  turnEndsAt: number | null;
}

/*
 * `RoomView` (o que cada socket recebe, sem tokens nem cartas alheias) e
 * `PlayerCredentials` vivem em `@fodinha/contract`, reexportados acima.
 */
