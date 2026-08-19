'use client';

interface Props {
  cards: number;
  forbidden: number | null;
  onBid: (value: number) => void;
}

/** Palpites possíveis. O gancho tira uma opção do último a falar. */
export function BidBar({ cards, forbidden, onBid }: Props) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="font-display text-2xl leading-none font-bold">Quantas você faz?</p>
      <div className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: cards + 1 }).map((_, value) => {
          const blocked = value === forbidden;
          return (
            <button
              key={value}
              type="button"
              disabled={blocked}
              onClick={() => onBid(value)}
              title={blocked ? 'O gancho não deixa fechar a conta' : undefined}
              className={`size-12 rounded-lg font-display text-2xl font-black transition ${
                blocked
                  ? 'cursor-not-allowed bg-mesa/50 text-giz/40 line-through'
                  : 'bg-carta text-noite hover:bg-lampada active:scale-95'
              }`}
            >
              {value}
            </button>
          );
        })}
      </div>
      {forbidden !== null && (
        <p className="text-[11px] text-giz">
          Você é o pé: não pode pedir {forbidden} e fechar a conta.
        </p>
      )}
    </div>
  );
}
