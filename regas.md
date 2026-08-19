# 1. Regras do Jogo

## Visão Geral e Vidas

* **Jogadores:** 2 a 8 jogadores.
* **Vidas Iniciais:** Cada jogador começa com 10 vidas.
* **Condição de Vitória:** Vence o último jogador a manter vidas ativas na mesa.
* **Perda de Vidas:** Ao final de cada rodada, o jogador perde vidas equivalente à diferença absoluta entre o palpite feito e as vazas (mãos) realmente ganhas:

  $$\Delta = |\text{vazas_ganhas} - \text{palpite}|$$

## Baralho e Hierarquia

* **Baralho:** Baralho de Truco com 40 cartas (sem 8, 9, 10 e coringas).
* **Força das Cartas Comuns:** $4 < 5 < 6 < 7 < Q < J < K < A < 2 < 3$.
* **Manilha:** Definida pela carta imediatamente superior ao Vira na sequência do Truco.
* **Desempate por Naipes:** Quando duas manilhas ou cartas iguais empatam em uma vaza, o desempate segue a ordem:

  **Paus (♣) > Copas (♥) > Espadas (♠) > Ouros (♦)**

## O Ciclo "Sobe e Desce"

A quantidade de cartas por jogador varia a cada rodada:

* **Início:** Começa em 1 carta e sobe de 1 em 1 a cada rodada.
* **Ápice:** Atinge o limite máximo de **9 cartas**.
* **Descida:** A partir de 9 cartas, diminui de 1 em 1 até retornar a 1 carta, reiniciando o ciclo.

## Regras de Palpite e Visibilidade Especial

### A Regra do Gancho (O Pé)

O último jogador a dar o palpite não pode escolher um número que faça a soma de todos os palpites ser igual ao total de cartas da rodada.

$$P_{\text{proibido}} = \text{cartas_da_rodada} - \sum P_{\text{anteriores}}$$

### Rodada de 1 Carta — Modo "Poker Indiano"

* O **Vira fica visível**.
* O jogador vê as cartas dos adversários.
* Sua própria mão permanece oculta até o momento exato em que ele a joga na mesa.

### Rodadas de 2 a 8 Cartas

* O **Vira fica visível**.
* A **própria mão fica visível**.
* As mãos dos adversários ficam ocultas.

### Rodada de 9 Cartas — Cegueira Total + Vira Oculto

* O **Vira permanece oculto** durante toda a fase de palpites.
* Nenhum jogador vê sua própria mão.
* Nenhum jogador vê a mão dos adversários.
* As cartas são reveladas individualmente à medida que são jogadas, **vaza a vaza**.
