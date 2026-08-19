# 2. Lógica do Sistema e Máquina de Estados

## Matriz de Visibilidade de Dados

| **Cartas da Rodada** | **Mão do Jogador (`own_hand`)** | **Mão dos Oponentes (`opponents`)** | **O Vira (`vira_card`)**                                |
| -------------------- | ------------------------------- | ----------------------------------- | ------------------------------------------------------- |
| **1 Carta**          | Oculto (revela ao jogar)        | Visível                             | Visível                                                 |
| **2 a 8 Cartas**     | Visível                         | Oculto                              | Visível                                                 |
| **9 Cartas**         | Oculto (revela ao jogar)        | Oculto                              | Oculto durante os palpites → Revela no início das vazas |

## Fluxo de Estados da Rodada

```text
[INIT_ROUND] ➔ [DEAL] ➔ [BIDDING_PHASE] ➔ [REVEAL_VIRA*] ➔ [TRICK_PHASE] ➔ [SCORE_ROUND] ➔ [CHECK_ELIMINATION]
```

> ***** O estado `REVEAL_VIRA` é executado apenas na rodada de 9 cartas, logo após o último palpite.

## Prevenção contra Cheating (Mãos Ocultas)

Para garantir que dados ocultos não possam ser inspecionados por meio das ferramentas de rede do navegador:

### 1. Payload de Distribuição (`DEAL`)

Se a mão do jogador deve permanecer oculta (rodadas de **1 e 9 cartas**), o servidor envia apenas identificadores genéricos dos slots:

```text
slot_0
slot_1
slot_2
...
```

O valor e o naipe das cartas **não são enviados ao cliente**.

### 2. Ação de Jogar (`PLAY_CARD`)

O cliente envia apenas o comando indicando qual slot deseja jogar:

```text
PLAY_CARD(slot_0)
```

O cliente não informa nem possui acesso ao valor ou ao naipe da carta.

### 3. Revelação em Tempo Real

O servidor:

1. Valida a jogada.
2. Identifica a carta real associada ao slot no estado interno da partida.
3. Remove a carta do estado do jogador.
4. Transmite a carta revelada via **WebSocket** para todos os clientes ativos na sala.
5. Os clientes executam a animação de *flip* para revelar a carta.

Dessa forma, informações de cartas ocultas permanecem exclusivamente no **estado autoritativo do servidor**, impedindo que o cliente descubra antecipadamente cartas que não deveria visualizar.
