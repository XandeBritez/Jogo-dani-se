<div align="center">

<img src="apps/web/public/cartas/3C.svg" width="70" alt="3 de paus" align="center">
<img src="apps/web/public/cartas/AH.svg" width="70" alt="Ás de copas" align="center">
<img src="apps/web/public/cartas/QD.svg" width="70" alt="Dama de ouros" align="center">
<img src="apps/web/public/cartas/2S.svg" width="70" alt="2 de espadas" align="center">
<img src="apps/web/public/cartas/KC.svg" width="70" alt="Rei de paus" align="center">

# Fodinha

**O baralho tem 40 cartas. Você tem uma mão e um palpite. O resto é blefe.**

Jogo de cartas brasileiro em tempo real — 2 a 8 jogadores, uma mesa, um código
de 5 letras para entrar.

</div>

---

## O jogo

A cada rodada você diz quantas vazas vai fazer. No fim, a mesa compara palpite
com resultado: a diferença — pra mais ou pra menos — sai em vidas. Todo mundo
começa com **10**. Vence quem sobrar.

<table>
<tr>
<td width="33%" valign="top">

**A manilha vira o jogo**

<img src="apps/web/public/cartas/7D.svg" width="60" alt="7 de ouros, o vira"><br>
Vira 7 → manilha é dama.
Qualquer dama bate qualquer
carta comum, até o 3.

</td>
<td width="33%" valign="top">

**Ninguém vê tudo igual**

Rodada de 1 carta: você vê a
mão dos outros, não a sua.
No pico do ciclo, ninguém vê
nada — nem o vira.

</td>
<td width="33%" valign="top">

**O gancho aperta o pé**

Quem distribui fala por
último e não pode fechar a
soma no total de cartas.
Sempre sobra ou falta um.

</td>
</tr>
</table>

## Rodar

```bash
pnpm install
pnpm dev          # server em :3001, web em :3000
pnpm test         # motor + salas + interface
pnpm infra        # Redis e Postgres via Docker (ainda não usados)
```

## Estrutura

| Pacote | O que faz |
| --- | --- |
| `packages/contract` | Tipos do WebSocket — fonte única dos dois lados, só tipos. |
| `apps/server` | NestJS + Socket.IO. Estado autoritativo da partida. |
| `apps/web` | Next.js PWA, mobile-first. |

O motor (`apps/server/src/game/`) é TypeScript puro, sem I/O: baralho, força
das cartas, ciclo de rodadas, palpites e pontuação vivem lá e são testados
isoladamente — nenhum deles precisa de um socket aberto pra ser verificado.

## Como as cartas ocultas ficam ocultas

<img src="apps/web/public/cartas/back.svg" width="50" align="right" alt="verso da carta">

O cliente nunca recebe uma carta que não pode ver. O servidor projeta o estado
por destinatário (`projectFor`) e o gateway emite **uma projeção por socket** —
nunca `server.to(sala).emit(...)`. Uma carta invisível chega como
`{ slot: 3, card: null }`, e o cliente joga informando o **slot**, não a
carta.

A interface decide o que desenhar por `card === null`, jamais deduzindo do
modo da rodada: assim uma falha de projeção vira carta em branco, nunca carta
errada revelada.

## Regras implementadas

- Baralho de truco (40 cartas), força `4 < 5 < 6 < 7 < Q < J < K < A < 2 < 3`.
- Manilha é a carta acima do vira, com volta de `3` para `4`.
- Naipes desempatam: paus > copas > espadas > ouros. Nunca há empate.
- Ciclo sobe-e-desce de 1 carta até o teto e de volta.
- **Teto dinâmico:** `min(9, floor(39 / jogadores))`. O documento original
  falava em 9 cartas fixas, o que é impossível com 5+ jogadores — sobram 39
  cartas depois do vira.
- Visibilidade: 1 carta = poker indiano (vê as alheias, não a sua);
  intermediárias = vê só a sua; **pico do ciclo** = ninguém vê nada e o vira
  fica oculto até o fim dos palpites.
- Regra do gancho: o último a falar não pode fechar a soma no total de cartas.

Tudo isso está explicado com exemplos jogáveis em **`/regras`**, dentro do
próprio app.

### Escolhas que o documento não definia

Dealer gira a cada rodada e fala por último; a primeira vaza é puxada por quem
palpitou primeiro; o vencedor da vaza puxa a próxima; não se obriga a seguir o
naipe; se a mesa toda zera junto, é empate.

### Relógio do turno

Ninguém trava a mesa. Quem está online tem **60s** para agir; quem cai tem
**15s** de carência — o bastante para um piscar de rede, e quem volta a tempo
retoma o turno com o relógio cheio. Estourado o prazo, o servidor joga uma
carta aleatória (ou um palpite válido) e a mesa segue.

O placar entre rodadas tem relógio próprio, mais curto: **15s** e a rodada
seguinte abre sozinha, com ou sem o anfitrião. A conexão de quem *não* está na
vez nunca reinicia o relógio de quem está.

## Arte das cartas

<div align="center">
<img src="apps/web/public/cartas/JS.svg" width="55" alt="Valete de espadas">
<img src="apps/web/public/cartas/4D.svg" width="55" alt="4 de ouros">
<img src="apps/web/public/cartas/KH.svg" width="55" alt="Rei de copas">
<img src="apps/web/public/cartas/5C.svg" width="55" alt="5 de paus">
<img src="apps/web/public/cartas/AS.svg" width="55" alt="Ás de espadas">
</div>

As 40 cartas em `apps/web/public/cartas/` vêm do
[vector-playing-cards](https://code.google.com/archive/p/vector-playing-cards/),
domínio público, **sem otimização** — os traçados originais, 7,8 MB no total.
Uma passagem de SVGO com `--precision=0` levava o conjunto a 1,5 MB, mas
arredondava as coordenadas e sujava as figuras J/Q/K; a nitidez ganhou da
economia. O verso é nosso, em CSS.

Cada carta é desenhada com a proporção real do arquivo (167 × 243) via
`aspect-[167/243]` e `object-contain`: sem isso a caixa fica levemente mais
larga que a arte e o `object-cover` come as bordas da carta.

O nome do arquivo é `rank + inicial do naipe` — `QH.svg`, `3C.svg` — e quem
monta esse caminho é `cardArt()` em `PlayingCard.tsx`. Cartas ocultas nunca
chegam a pedir arte nenhuma: sem `card`, o componente devolve o verso e para
por aí.

## Notas de ambiente

- Redis e Postgres estão no `docker-compose.yml` mas ainda não são usados: as
  partidas vivem em memória. Eles entram quando houver contas, ranking e
  histórico.
- `pnpm --filter server start:dev` (o `nest --watch`) quebra quando rodado a
  partir do Git Bash: o CLI chama `taskkill`, que não está no PATH desse
  shell. Ele morre em silêncio e deixa o processo antigo servindo código
  velho. Use `pnpm --filter server build && node apps/server/dist/main.js`,
  ou rode o watch pelo PowerShell.

<div align="center">

---

<sub>Baralho de truco. Sem 8, 9, 10, sem coringa, sem dó.</sub>

</div>
