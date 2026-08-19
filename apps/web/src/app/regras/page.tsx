import type { Metadata } from 'next';
import Link from 'next/link';
import { Lives } from '@/components/Lives';
import { Painel } from '@/components/Painel';
import { PlayingCard } from '@/components/PlayingCard';
import { Duelo, Fileira } from '@/components/regras/Demo';
import type { Card, Rank, Suit } from '@/lib/types';

/** Atalho local: esta página é um server component e monta as cartas de exemplo. */
const c = (rank: Rank, suit: Suit): Card => ({ rank, suit });

export const metadata: Metadata = {
  title: 'Como se joga · Fodinha',
  description:
    'As regras do Fodinha: palpites, manilha, o gancho do pé e as rodadas em que você não vê a própria mão.',
};

function Secao({
  titulo,
  chamada,
  children,
}: {
  titulo: string;
  chamada?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-mesa-alta pt-7">
      <h2 className="font-display text-3xl leading-none font-black">{titulo}</h2>
      {chamada && <p className="mt-2 text-sm text-giz">{chamada}</p>}
      <div className="mt-4 flex flex-col gap-3 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

export default function Regras() {
  return (
    // Conteúdo de leitura, não de jogo: cabe na mesma moldura, mas rola por
    // dentro dela — só o cabeçalho fica fixo, como no painel da mesa.
    <Painel
      header={
        <header className="shrink-0 border-b border-mesa-alta px-6 py-4">
          <Link
            href="/"
            className="font-mono text-[11px] tracking-[0.2em] text-giz underline underline-offset-4"
          >
            ← VOLTAR
          </Link>
          <h1 className="mt-2 font-display text-4xl leading-[0.85] font-black">Como se joga</h1>
          <p className="mt-2 text-sm text-giz">
            Você diz quantas vazas vai fazer. Se errar, paga a diferença em vidas. Simples de
            entender, difícil de acertar.
          </p>
        </header>
      }
    >
      <main className="mx-auto flex w-full max-w-2xl min-h-0 flex-1 flex-col gap-9 overflow-y-auto p-6 pb-10">

      <Secao
        titulo="As vidas"
        chamada="Todo mundo começa com dez. Vence quem sobrar."
      >
        <p>
          No fim de cada rodada você compara o que prometeu com o que fez. A diferença, para
          mais ou para menos, custa uma vida cada. Prometeu duas e fez duas: passou ileso.
          Prometeu duas e fez quatro: perdeu duas.
        </p>
        <div className="flex flex-wrap items-center gap-6 rounded-xl bg-mesa/50 p-4">
          <div>
            <Lives lives={10} size="lg" />
            <p className="mt-1 font-mono text-[11px] text-giz">inteiro</p>
          </div>
          <div>
            <Lives lives={7} size="lg" />
            <p className="mt-1 font-mono text-[11px] text-giz">errou três vezes</p>
          </div>
          <div>
            <Lives lives={0} eliminated size="lg" />
            <p className="mt-1 font-mono text-[11px] text-giz">fora da mesa</p>
          </div>
        </div>
        <p>
          Fazer mais vazas do que prometeu dói igual a fazer menos. Ganhar uma vaza que você
          não queria é o jeito mais comum de perder vida no Fodinha.
        </p>
      </Secao>

      <Secao
        titulo="O baralho"
        chamada="Quarenta cartas: o baralho de truco, sem 8, 9, 10 e curingas."
      >
        <p>A força sobe assim, da mais fraca para a mais forte:</p>
        <Fileira
          cartas={[
            c('4', 'diamonds'),
            c('5', 'diamonds'),
            c('6', 'diamonds'),
            c('7', 'diamonds'),
            c('Q', 'diamonds'),
            c('J', 'diamonds'),
            c('K', 'diamonds'),
            c('A', 'diamonds'),
            c('2', 'diamonds'),
            c('3', 'diamonds'),
          ]}
          legenda="Repare que a dama vem antes do valete, e que o 2 e o 3 são as cartas mais fortes — não o ás."
        />
        <Duelo
          esquerda={c('3', 'clubs')}
          direita={c('A', 'clubs')}
          vence="esquerda"
          nota="O 3 bate o ás. É a carta comum mais alta do baralho."
        />
      </Secao>

      <Secao
        titulo="A manilha"
        chamada="Uma carta virada define quem manda na rodada."
      >
        <p>
          Antes de distribuir, uma carta é virada na mesa: o <strong>vira</strong>. A manilha
          é a carta <em>imediatamente acima</em> dela na ordem de força. Se o vira é o 7, as
          manilhas da rodada são as quatro damas.
        </p>
        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-mesa/50 p-4">
          <div className="text-center">
            <p className="mb-1.5 font-mono text-[10px] tracking-widest text-giz">VIRA</p>
            <PlayingCard card={c('7', 'diamonds')} size="md" animate={false} />
          </div>
          <span className="font-display text-3xl text-lampada">→</span>
          <div>
            <p className="mb-1.5 font-mono text-[10px] tracking-widest text-giz">MANILHAS</p>
            <div className="flex gap-1.5">
              <PlayingCard card={c('Q', 'diamonds')} size="md" animate={false} isManilha />
              <PlayingCard card={c('Q', 'spades')} size="md" animate={false} isManilha />
              <PlayingCard card={c('Q', 'hearts')} size="md" animate={false} isManilha />
              <PlayingCard card={c('Q', 'clubs')} size="md" animate={false} isManilha />
            </div>
          </div>
        </div>
        <p>
          Qualquer manilha bate qualquer carta comum, inclusive o 3. A sequência dá a volta:
          se o vira for o 3, que é a carta mais alta, a manilha passa a ser o 4.
        </p>
        <Duelo
          esquerda={c('3', 'clubs')}
          direita={c('4', 'diamonds')}
          vence="direita"
          nota="Vira 3 na mesa: o 4 de ouros vira manilha e atropela o 3 de paus."
        />
      </Secao>

      <Secao
        titulo="Quando duas cartas empatam"
        chamada="Não existe empate no Fodinha: o naipe decide."
      >
        <p>Se duas manilhas caem na mesma vaza, ou duas cartas de mesmo valor, vale a ordem:</p>
        <Fileira
          cartas={[
            c('Q', 'clubs'),
            c('Q', 'hearts'),
            c('Q', 'spades'),
            c('Q', 'diamonds'),
          ]}
          size="md"
          destaque={0}
          legenda="Paus, copas, espadas, ouros — da mais forte para a mais fraca. Paus manda em todas."
        />
      </Secao>

      <Secao
        titulo="A rodada, passo a passo"
        chamada="Aqui a ordem importa: cada etapa depende da anterior."
      >
        <ol className="flex flex-col gap-4">
          {[
            {
              n: '01',
              t: 'Distribuir',
              d: 'Sai o vira e cada um recebe suas cartas. Quantas depende da rodada — a primeira é de uma carta só.',
            },
            {
              n: '02',
              t: 'Palpitar',
              d: 'Cada jogador diz quantas vazas acha que vai fazer. Começa quem está à esquerda de quem distribuiu.',
            },
            {
              n: '03',
              t: 'Jogar as vazas',
              d: 'Uma carta por pessoa, por vaza. A mais forte leva, e quem levou puxa a próxima. Você não é obrigado a seguir o naipe.',
            },
            {
              n: '04',
              t: 'Pagar',
              d: 'Compara palpite com vazas feitas. A diferença sai em vidas. Quem zera, sai da mesa.',
            },
          ].map((passo) => (
            <li key={passo.n} className="flex gap-3">
              <span className="font-mono text-sm text-lampada">{passo.n}</span>
              <div>
                <p className="font-display text-xl leading-tight font-bold">{passo.t}</p>
                <p className="text-[15px] leading-relaxed text-giz">{passo.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="rounded-xl bg-mesa/50 p-4">
          <p className="mb-2 font-display text-lg">Uma vaza de exemplo</p>
          <Fileira
            cartas={[c('K', 'hearts'), c('2', 'spades'), c('Q', 'diamonds')]}
            size="md"
            destaque={2}
            legenda="Vira 7: a dama de ouros é manilha e leva a vaza, mesmo sendo a carta mais fraca das três em valor comum."
          />
        </div>
      </Secao>

      <Secao
        titulo="O gancho"
        chamada="O último a falar não pode deixar a conta fechada."
      >
        <p>
          Quem distribui é o <strong>pé</strong> e palpita por último — com uma restrição: a
          soma dos palpites não pode bater com o número de cartas da rodada. Sempre sobra ou
          falta alguém, então nunca dá para todo mundo acertar.
        </p>
        <div className="rounded-xl bg-mesa/50 p-4 font-mono text-sm">
          <p className="text-giz">Rodada de 3 cartas</p>
          <p className="mt-2">Ana pediu 1 · Bruno pediu 1 · faltam você</p>
          <p className="mt-2 text-sangue">Você não pode pedir 1 — fecharia em 3.</p>
          <p className="text-giz">Pode pedir 0, 2 ou 3.</p>
        </div>
        <p>
          Na mesa, os números proibidos aparecem riscados: não dá para pedir por engano.
        </p>
      </Secao>

      <Secao
        titulo="As rodadas mudam de tamanho"
        chamada="Sobe de uma em uma até o teto, depois desce de volta."
      >
        <p>
          A primeira rodada tem uma carta, a segunda duas, e assim por diante até o limite da
          mesa. Chegando lá, o caminho é de volta até uma carta, e recomeça.
        </p>
        <p>
          O teto depende de quantos ainda estão jogando, porque o baralho tem 40 cartas e uma
          delas vira sempre. Com muita gente na mesa, cabe menos carta na mão de cada um:
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-80 border-collapse text-sm">
            <thead>
              <tr className="border-b border-mesa-alta text-left font-mono text-[11px] tracking-wider text-giz">
                <th className="py-2 font-normal">JOGADORES</th>
                <th className="py-2 font-normal">TETO DE CARTAS</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {[
                ['2 a 4', '9'],
                ['5', '7'],
                ['6', '6'],
                ['7', '5'],
                ['8', '4'],
              ].map(([jog, teto]) => (
                <tr key={jog} className="border-b border-mesa-alta/40">
                  <td className="py-2">{jog}</td>
                  <td className="py-2 text-lampada">{teto}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-giz">
          Conforme os jogadores vão sendo eliminados, o teto sobe: com a mesa menor, sobra
          carta para todo mundo.
        </p>
      </Secao>

      <Secao
        titulo="Nem sempre você vê suas cartas"
        chamada="É aqui que o Fodinha fica interessante."
      >
        <p>O que fica visível muda conforme o tamanho da rodada.</p>

        <div className="flex flex-col gap-5 rounded-xl bg-mesa/50 p-4">
          <div>
            <p className="font-display text-xl font-bold">Rodada de 1 carta · poker indiano</p>
            <p className="text-sm text-giz">
              Você vê a carta de todo mundo, menos a sua. Todos sabem o que você tem, você
              não.
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-4">
              <div className="text-center">
                <PlayingCard card={null} size="md" animate={false} />
                <p className="mt-1 font-mono text-[10px] text-giz">a sua</p>
              </div>
              <div className="text-center">
                <div className="flex gap-1.5">
                  <PlayingCard card={c('A', 'spades')} size="md" animate={false} />
                  <PlayingCard card={c('5', 'hearts')} size="md" animate={false} />
                </div>
                <p className="mt-1 font-mono text-[10px] text-giz">as dos outros</p>
              </div>
            </div>
          </div>

          <div className="border-t border-mesa-alta pt-4">
            <p className="font-display text-xl font-bold">Rodadas intermediárias</p>
            <p className="text-sm text-giz">O normal: você vê sua mão, e mais nada.</p>
            <div className="mt-3 flex flex-wrap items-end gap-4">
              <div className="text-center">
                <div className="flex gap-1.5">
                  <PlayingCard card={c('K', 'clubs')} size="md" animate={false} />
                  <PlayingCard card={c('7', 'hearts')} size="md" animate={false} />
                  <PlayingCard card={c('4', 'spades')} size="md" animate={false} />
                </div>
                <p className="mt-1 font-mono text-[10px] text-giz">a sua</p>
              </div>
              <div className="text-center">
                <div className="flex gap-1.5">
                  <PlayingCard card={null} size="md" animate={false} />
                  <PlayingCard card={null} size="md" animate={false} />
                </div>
                <p className="mt-1 font-mono text-[10px] text-giz">as dos outros</p>
              </div>
            </div>
          </div>

          <div className="border-t border-mesa-alta pt-4">
            <p className="font-display text-xl font-bold">A maior rodada · às cegas</p>
            <p className="text-sm text-giz">
              Ninguém vê nada — nem a própria mão, nem a dos outros, nem o vira. Você palpita
              no escuro, e as cartas só aparecem quando são jogadas.
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-4">
              <div className="text-center">
                <div className="flex gap-1.5">
                  <PlayingCard card={null} size="md" animate={false} />
                  <PlayingCard card={null} size="md" animate={false} />
                  <PlayingCard card={null} size="md" animate={false} />
                </div>
                <p className="mt-1 font-mono text-[10px] text-giz">a sua</p>
              </div>
              <div className="text-center">
                <PlayingCard card={null} size="md" animate={false} />
                <p className="mt-1 font-mono text-[10px] text-giz">o vira</p>
              </div>
            </div>
          </div>
        </div>
      </Secao>

      <Secao titulo="O relógio" chamada="Ninguém segura a mesa.">
        <p>
          Você tem <strong>60 segundos</strong> para palpitar ou jogar. Estourou, o servidor
          joga uma carta qualquer da sua mão e a partida segue.
        </p>
        <p>
          Se a sua internet cair, a mesa espera <strong>15 segundos</strong> antes de jogar
          por você — dá tempo de voltar. Quem reconecta a tempo recebe o relógio cheio de
          novo.
        </p>
      </Secao>

      <footer className="border-t border-mesa-alta pt-7">
        <Link
          href="/"
          className="inline-block rounded-xl bg-lampada px-6 py-3 font-display text-xl font-black text-noite"
        >
          Abrir uma mesa
        </Link>
      </footer>
      </main>
    </Painel>
  );
}
