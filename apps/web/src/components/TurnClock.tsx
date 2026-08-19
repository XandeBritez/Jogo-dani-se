'use client';

import { useEffect, useState } from 'react';

interface Props {
  /** Epoch ms em que o servidor joga sozinho. `null` = relógio parado. */
  endsAt: number | null;
}

/**
 * Quanto falta até o servidor jogar pelo jogador da vez. Fica discreto até a
 * reta final, quando vira o único aviso que importa.
 */
export function TurnClock({ endsAt }: Props) {
  const [left, setLeft] = useState<number | null>(null);
  // O prazo muda conforme o jogador esteja online ou na carência, então a
  // escala da barra vem do próprio relógio, não de um total fixo.
  const [total, setTotal] = useState(1);

  useEffect(() => {
    if (endsAt === null) {
      setLeft(null);
      return;
    }
    setTotal(Math.max(1, endsAt - Date.now()));
    const tick = () => setLeft(Math.max(0, endsAt - Date.now()));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [endsAt]);

  if (left === null) return null;

  const seconds = Math.ceil(left / 1000);
  const ratio = Math.max(0, Math.min(1, left / total));
  const apertado = left <= 10_000;

  return (
    <div className="flex items-center gap-2" aria-live="off">
      <div className="h-1 w-24 overflow-hidden rounded-full bg-mesa-alta">
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-linear"
          style={{
            width: `${ratio * 100}%`,
            background: apertado ? 'var(--color-sangue)' : 'var(--color-lampada)',
          }}
        />
      </div>
      <span
        className={`font-mono text-[11px] tabular-nums ${
          apertado ? 'text-sangue' : 'text-giz'
        }`}
      >
        {seconds}s
      </span>
    </div>
  );
}
