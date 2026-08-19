import { plainToInstance } from 'class-transformer';
import {
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  validateSync,
} from 'class-validator';
import { GameError } from '../game/engine';

export class CreateRoomDto {
  @IsString()
  @Length(2, 20)
  name!: string;
}

export class JoinRoomDto {
  @IsString()
  @Matches(/^[A-Za-z0-9]{5}$/, { message: 'Código de sala inválido' })
  roomId!: string;

  @IsString()
  @Length(2, 20)
  name!: string;
}

export class RejoinRoomDto {
  @IsString()
  @Matches(/^[A-Za-z0-9]{5}$/, { message: 'Código de sala inválido' })
  roomId!: string;

  @IsString()
  @Length(36, 36)
  playerId!: string;

  @IsString()
  @Length(48, 48)
  token!: string;
}

export class BidDto {
  @IsInt()
  @Min(0)
  @Max(9)
  bid!: number;
}

export class PlayCardDto {
  @IsInt()
  @Min(0)
  @Max(8)
  slot!: number;
}

/**
 * Valida o payload cru do socket. Retorna a instância tipada ou lança
 * `GameError`, para o gateway responder sempre no mesmo formato de ack.
 */
export function validateDto<T extends object>(
  cls: new () => T,
  payload: unknown,
): T {
  if (typeof payload !== 'object' || payload === null) {
    throw new GameError('INVALID_PAYLOAD', 'Payload inválido');
  }
  const instance = plainToInstance(cls, payload, {
    excludeExtraneousValues: false,
  });
  const errors = validateSync(instance as object, {
    whitelist: true,
    forbidNonWhitelisted: false,
  });
  if (errors.length > 0) {
    const message = Object.values(errors[0].constraints ?? {})[0] ?? 'Payload inválido';
    throw new GameError('VALIDATION_FAILED', message);
  }
  return instance;
}
