import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameError, forbiddenBidFor } from '../game/engine';
import {
  ABSENT_GRACE_MS,
  ROUND_END_MS,
  RoomService,
  TURN_TIMEOUT_MS,
} from './room.service';
import type { PlayerCredentials, Room } from './room.types';

describe('RoomService', () => {
  let service: RoomService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = new RoomService();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Cria uma sala com `n` jogadores; devolve as credenciais na ordem de entrada. */
  const seatRoom = (n: number): PlayerCredentials[] => {
    const host = service.createRoom('Host', 'sock-0');
    const all = [host];
    for (let i = 1; i < n; i++) {
      all.push(service.joinRoom(host.roomId, `Jogador ${i}`, `sock-${i}`));
    }
    return all;
  };

  describe('lobby', () => {
    it('cria a sala com código de 5 caracteres e o criador como host', () => {
      const creds = service.createRoom('Alexandre', 'sock-0');
      expect(creds.roomId).toMatch(/^[A-Z2-9]{5}$/);

      const view = service.viewFor(service.getRoom(creds.roomId), creds.playerId);
      expect(view.you.isHost).toBe(true);
      expect(view.status).toBe('LOBBY');
      expect(view.canStart).toBe(false); // ainda sozinho
    });

    it('recusa nomes curtos e sala inexistente', () => {
      expect(() => service.createRoom('A', 'sock-0')).toThrow(GameError);
      expect(() => service.joinRoom('ZZZZZ', 'Fulano', 'sock-1')).toThrow(GameError);
    });

    it('limita a mesa em 8 jogadores', () => {
      const [host] = seatRoom(8);
      expect(() => service.joinRoom(host.roomId, 'Nono', 'sock-8')).toThrow(GameError);
    });

    it('bloqueia entrada depois que a partida começa', () => {
      const [host] = seatRoom(3);
      service.startMatch(host.roomId, host.playerId, 7);
      expect(() => service.joinRoom(host.roomId, 'Atrasado', 'sock-9')).toThrow(GameError);
    });

    it('libera canStart só para o host com gente suficiente', () => {
      const [host, guest] = seatRoom(2);
      const room = service.getRoom(host.roomId);
      expect(service.viewFor(room, host.playerId).canStart).toBe(true);
      expect(service.viewFor(room, guest.playerId).canStart).toBe(false);
    });
  });

  describe('autorização', () => {
    it('só o host inicia a partida', () => {
      const [host, guest] = seatRoom(3);
      expect(() => service.startMatch(host.roomId, guest.playerId)).toThrow(GameError);
      expect(() => service.startMatch(host.roomId, host.playerId, 7)).not.toThrow();
    });

    it('só o host avança de rodada', () => {
      const [host, guest] = seatRoom(3);
      const room = playRound(service, host, 7);
      expect(room.match!.phase).toBe('ROUND_END');
      expect(() => service.nextRound(host.roomId, guest.playerId)).toThrow(GameError);
      expect(() => service.nextRound(host.roomId, host.playerId)).not.toThrow();
    });

    it('recusa avançar com a rodada em andamento', () => {
      const [host] = seatRoom(3);
      service.startMatch(host.roomId, host.playerId, 7);
      expect(() => service.nextRound(host.roomId, host.playerId)).toThrow(GameError);
    });

    it('recusa jogada de quem não está na vez', () => {
      const [host] = seatRoom(3);
      const room = service.startMatch(host.roomId, host.playerId, 7);
      const foraDaVez = room.match!.players.find(
        (_, i) => i !== room.match!.turnIndex,
      )!;
      expect(() => service.bid(host.roomId, foraDaVez.id, 0)).toThrow(GameError);
    });
  });

  describe('reconexão', () => {
    it('quem sai do lobby perde a vaga e não reconecta', () => {
      const [host, guest] = seatRoom(2);
      service.disconnect('sock-1');

      expect(service.getRoom(host.roomId).players).toHaveLength(1);
      expect(() =>
        service.rejoin(host.roomId, guest.playerId, guest.token, 'sock-novo'),
      ).toThrow(GameError);
    });

    it('mantém o jogador na mesa quando ele cai durante a partida', () => {
      const [host, guest] = seatRoom(3);
      service.startMatch(host.roomId, host.playerId, 7);

      service.disconnect('sock-1');
      const room = service.getRoom(host.roomId);
      expect(room.players).toHaveLength(3);
      expect(room.players.find((p) => p.id === guest.playerId)!.connected).toBe(false);
      // Não recebe emissões enquanto está fora.
      expect(service.recipients(room).map((r) => r.playerId)).not.toContain(guest.playerId);

      service.rejoin(host.roomId, guest.playerId, guest.token, 'sock-novo');
      expect(room.players.find((p) => p.id === guest.playerId)!.connected).toBe(true);
      expect(service.recipients(room).map((r) => r.playerId)).toContain(guest.playerId);
    });

    it('recusa token errado e id inventado', () => {
      const [host, guest] = seatRoom(3);
      service.startMatch(host.roomId, host.playerId, 7);
      const tokenFalso = 'f'.repeat(guest.token.length);

      expect(() =>
        service.rejoin(host.roomId, guest.playerId, tokenFalso, 'sock-x'),
      ).toThrow(GameError);
      expect(() =>
        service.rejoin(host.roomId, 'id-inexistente', guest.token, 'sock-x'),
      ).toThrow(GameError);
    });

    it('promove um novo host quando o host abandona o lobby', () => {
      const [host, guest] = seatRoom(2);
      service.disconnect('sock-0');
      const room = service.getRoom(host.roomId);
      expect(room.players).toHaveLength(1);
      expect(room.players[0].id).toBe(guest.playerId);
      expect(room.players[0].isHost).toBe(true);
    });

    it('passa o comando adiante quando o host cai no meio da partida', () => {
      const [host, guest] = seatRoom(3);
      const room = playRound(service, host, 7);
      expect(room.match!.phase).toBe('ROUND_END');

      service.disconnect('sock-0');

      // Antes o host desconectado travava a mesa: ninguém podia avançar.
      expect(room.players.find((p) => p.id === host.playerId)!.isHost).toBe(false);
      expect(room.players.filter((p) => p.isHost)).toHaveLength(1);
      expect(() => service.nextRound(room.id, guest.playerId)).not.toThrow();
    });

    it('mantém o host quando não há mais ninguém online', () => {
      const [host, guest] = seatRoom(2);
      service.startMatch(host.roomId, host.playerId, 7);
      service.disconnect('sock-1');
      service.disconnect('sock-0');

      const room = service.getRoom(host.roomId);
      expect(room.players.find((p) => p.id === host.playerId)!.isHost).toBe(true);
      expect(room.players.find((p) => p.id === guest.playerId)!.isHost).toBe(false);
    });

    it('um socket não pode ocupar dois assentos', () => {
      const [host] = seatRoom(2);
      // Botão de "criar sala" clicado duas vezes no mesmo socket.
      const segunda = service.createRoom('Host de novo', 'sock-0');

      const primeira = service.getRoom(host.roomId);
      expect(primeira.players.map((p) => p.id)).not.toContain(host.playerId);
      expect(service.recipients(primeira).map((r) => r.socketId)).not.toContain('sock-0');
      expect(service.recipients(service.getRoom(segunda.roomId))).toHaveLength(1);
    });

    it('entrar em outra sala libera o assento anterior', () => {
      const [host] = seatRoom(2);
      const outra = service.createRoom('Dono', 'sock-9');
      service.joinRoom(outra.roomId, 'Migrante', 'sock-1');

      expect(service.getRoom(host.roomId).players).toHaveLength(1);
      expect(service.getRoom(outra.roomId).players).toHaveLength(2);
      expect(service.findRoomBySocket('sock-1')!.roomId).toBe(outra.roomId);
    });

    it('descarta a sala quando o último jogador sai do lobby', () => {
      const [host] = seatRoom(1);
      service.disconnect('sock-0');
      expect(() => service.getRoom(host.roomId)).toThrow(GameError);
    });
  });

  describe('partida pela sala', () => {
    it('roda uma rodada inteira e marca o placar', () => {
      const [host] = seatRoom(4);
      const room = playRound(service, host, 21);

      expect(room.status).toBe('IN_GAME');
      expect(room.match!.phase).toBe('ROUND_END');
      expect(room.match!.lastRoundResults).toHaveLength(4);
    });

    it('marca a sala como encerrada no fim da partida', () => {
      const [host] = seatRoom(2);
      service.startMatch(host.roomId, host.playerId, 5);

      for (let i = 0; i < 300; i++) {
        const room = service.getRoom(host.roomId);
        if (room.match!.phase === 'MATCH_END') break;
        if (room.match!.phase === 'ROUND_END') {
          service.nextRound(host.roomId, host.playerId);
          continue;
        }
        advance(service, host.roomId);
      }

      const room = service.getRoom(host.roomId);
      expect(room.match!.phase).toBe('MATCH_END');
      expect(room.status).toBe('FINISHED');
    });
  });

  describe('relógio do turno', () => {
    it('dá tempo de pensar a quem está online', () => {
      const [host] = seatRoom(3);
      const room = service.startMatch(host.roomId, host.playerId, 7);
      const daVez = room.match!.players[room.match!.turnIndex];

      expect(room.turnEndsAt).toBe(Date.now() + TURN_TIMEOUT_MS);

      vi.advanceTimersByTime(TURN_TIMEOUT_MS - 1000);
      expect(room.match!.players.find((p) => p.id === daVez.id)!.bid).toBeNull();

      vi.advanceTimersByTime(1000);
      // Estourou: o servidor palpitou por ele e a vez seguiu.
      expect(room.match!.players.find((p) => p.id === daVez.id)!.bid).not.toBeNull();
      expect(room.match!.players[room.match!.turnIndex].id).not.toBe(daVez.id);
    });

    it('encurta o prazo para quem caiu, sem agir na hora', () => {
      const [host] = seatRoom(3);
      const room = service.startMatch(host.roomId, host.playerId, 7);
      const daVez = room.match!.players[room.match!.turnIndex];
      const socketDaVez = `sock-${room.match!.players.findIndex((p) => p.id === daVez.id)}`;

      service.disconnect(socketDaVez);
      // Um piscar de rede não pode custar uma jogada.
      expect(room.match!.players.find((p) => p.id === daVez.id)!.bid).toBeNull();
      expect(room.turnEndsAt).toBe(Date.now() + ABSENT_GRACE_MS);

      vi.advanceTimersByTime(ABSENT_GRACE_MS);
      expect(room.match!.players.find((p) => p.id === daVez.id)!.bid).not.toBeNull();
    });

    it('devolve o relógio cheio a quem reconecta dentro da carência', () => {
      const [host, guest] = seatRoom(3);
      const room = service.startMatch(host.roomId, host.playerId, 7);
      // Garante que o ausente seja justamente quem está na vez.
      while (room.match!.players[room.match!.turnIndex].id !== guest.playerId) {
        const turn = room.match!.players[room.match!.turnIndex];
        service.bid(room.id, turn.id, 0);
      }

      service.disconnect('sock-1');
      vi.advanceTimersByTime(ABSENT_GRACE_MS - 2000);
      service.rejoin(room.id, guest.playerId, guest.token, 'sock-novo');

      expect(room.turnEndsAt).toBe(Date.now() + TURN_TIMEOUT_MS);
      vi.advanceTimersByTime(ABSENT_GRACE_MS);
      // Voltou a tempo: ninguém palpitou por ele.
      expect(room.match!.players.find((p) => p.id === guest.playerId)!.bid).toBeNull();
    });

    it('respeita o gancho ao palpitar pelo ausente', () => {
      const [host] = seatRoom(3);
      const room = service.startMatch(host.roomId, host.playerId, 7);
      const dealer = room.match!.players[room.match!.dealerIndex];

      while (room.match!.players[room.match!.turnIndex].id !== dealer.id) {
        const turn = room.match!.players[room.match!.turnIndex];
        service.bid(host.roomId, turn.id, 0);
      }
      const proibido = forbiddenBidFor(room.match!, dealer.id);
      expect(proibido).not.toBeNull();

      vi.advanceTimersByTime(TURN_TIMEOUT_MS);

      expect(room.match!.players.find((p) => p.id === dealer.id)!.bid).not.toBe(proibido);
      expect(room.match!.phase).toBe('TRICKS');
    });

    it('leva a rodada até o fim quando a mesa inteira cai', () => {
      const [host] = seatRoom(3);
      const room = service.startMatch(host.roomId, host.playerId, 7);

      service.disconnect('sock-0');
      service.disconnect('sock-1');
      service.disconnect('sock-2');

      // Uma carência por jogada, encadeadas até o placar aparecer.
      for (let i = 0; i < 20 && room.match!.phase !== 'ROUND_END'; i++) {
        vi.advanceTimersByTime(ABSENT_GRACE_MS);
      }

      expect(room.match!.phase).toBe('ROUND_END');
      expect(room.match!.lastRoundResults).toHaveLength(3);
    });

    it('não é reiniciado pela conexão de quem não está na vez', () => {
      const creds = seatRoom(3);
      const [host] = creds;
      const room = service.startMatch(host.roomId, host.playerId, 7);
      const daVez = room.match!.players[room.match!.turnIndex];
      const prazoOriginal = room.turnEndsAt;

      vi.advanceTimersByTime(30_000);
      const indiceOutro = room.match!.players.findIndex((p) => p.id !== daVez.id);
      const outro = creds[indiceOutro];

      // Wifi instável de terceiro não pode dar tempo infinito a quem joga.
      service.disconnect(`sock-${indiceOutro}`);
      expect(room.turnEndsAt).toBe(prazoOriginal);

      service.rejoin(room.id, outro.playerId, outro.token, 'sock-outro-novo');
      expect(room.turnEndsAt).toBe(prazoOriginal);

      vi.advanceTimersByTime(TURN_TIMEOUT_MS - 30_000);
      expect(room.match!.players.find((p) => p.id === daVez.id)!.bid).not.toBeNull();
    });

    it('abre a próxima rodada sozinho se o anfitrião não clica', () => {
      const [host] = seatRoom(3);
      const room = playRound(service, host, 7);
      expect(room.match!.phase).toBe('ROUND_END');

      // O placar também tem relógio: um host distraído não trava a mesa.
      expect(room.turnEndsAt).toBe(Date.now() + ROUND_END_MS);

      vi.advanceTimersByTime(ROUND_END_MS);
      expect(room.match!.phase).toBe('BIDDING');
      expect(room.match!.roundNumber).toBe(2);
    });

    it('não arma relógio depois que a partida acaba', () => {
      const [host] = seatRoom(2);
      service.startMatch(host.roomId, host.playerId, 5);

      for (let i = 0; i < 400; i++) {
        const room = service.getRoom(host.roomId);
        if (room.match!.phase === 'MATCH_END') break;
        vi.advanceTimersByTime(TURN_TIMEOUT_MS);
      }

      const room = service.getRoom(host.roomId);
      expect(room.match!.phase).toBe('MATCH_END');
      expect(room.turnEndsAt).toBeNull();
    });

    it('avisa o gateway quando joga sozinho', () => {
      const avisos: string[] = [];
      service.setChangeListener((r) => avisos.push(r.id));

      const [host] = seatRoom(3);
      service.startMatch(host.roomId, host.playerId, 7);
      expect(avisos).toHaveLength(0);

      vi.advanceTimersByTime(TURN_TIMEOUT_MS);
      expect(avisos).toEqual([host.roomId]);
    });
  });


  describe('projeção por destinatário', () => {
    it('cada jogador recebe uma view diferente da mesma sala', () => {
      const [host, guest] = seatRoom(4);
      const room = service.startMatch(host.roomId, host.playerId, 21);

      const viewHost = service.viewFor(room, host.playerId);
      const viewGuest = service.viewFor(room, guest.playerId);

      expect(viewHost.you.id).toBe(host.playerId);
      expect(viewGuest.you.id).toBe(guest.playerId);
      // Rodada de 1 carta: cada um enxerga todas as mãos, menos a própria.
      const maoPropriaDoHost = viewHost.match!.players.find((p) => p.id === host.playerId)!;
      const maoDoHostVistaPeloGuest = viewGuest.match!.players.find(
        (p) => p.id === host.playerId,
      )!;
      expect(maoPropriaDoHost.hand[0].card).toBeNull();
      expect(maoDoHostVistaPeloGuest.hand[0].card).not.toBeNull();
    });

    it('nunca expõe tokens na view', () => {
      const [host] = seatRoom(3);
      const room = service.startMatch(host.roomId, host.playerId, 7);
      for (const player of room.players) {
        const json = JSON.stringify(service.viewFor(room, player.id));
        for (const other of room.players) {
          expect(json).not.toContain(other.token);
        }
      }
    });
  });
});

/** Empurra a rodada corrente até o fim, sempre pelo jogador da vez. */
function advance(service: RoomService, roomId: string): void {
  const match = service.getRoom(roomId).match!;
  const player = match.players[match.turnIndex];
  if (match.phase === 'BIDDING') {
    const forbidden = forbiddenBidFor(match, player.id);
    service.bid(roomId, player.id, forbidden === 0 ? 1 : 0);
    return;
  }
  if (match.phase === 'TRICKS') {
    service.play(
      roomId,
      player.id,
      player.hand.findIndex((card) => card !== null),
    );
  }
}

function playRound(service: RoomService, host: PlayerCredentials, seed: number): Room {
  service.startMatch(host.roomId, host.playerId, seed);
  for (let i = 0; i < 200; i++) {
    const match = service.getRoom(host.roomId).match!;
    if (match.phase !== 'BIDDING' && match.phase !== 'TRICKS') break;
    advance(service, host.roomId);
  }
  return service.getRoom(host.roomId);
}
