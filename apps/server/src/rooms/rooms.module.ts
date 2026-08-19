import { Module } from '@nestjs/common';
import { GameGateway } from './game.gateway';
import {
  ABSENT_GRACE_MS,
  ROUND_END_MS,
  RoomService,
  TURN_TIMEOUT_MS,
  TURN_TIMINGS,
} from './room.service';

@Module({
  providers: [
    // Registrado explicitamente para poder ser sobrescrito nos testes.
    {
      provide: TURN_TIMINGS,
      useValue: {
        turnMs: TURN_TIMEOUT_MS,
        graceMs: ABSENT_GRACE_MS,
        roundEndMs: ROUND_END_MS,
      },
    },
    RoomService,
    GameGateway,
  ],
  exports: [RoomService],
})
export class RoomsModule {}
