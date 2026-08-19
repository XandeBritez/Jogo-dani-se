'use client';

import { motion } from 'framer-motion';

/**
 * A seta que aponta quem joga agora. Balança de leve para chamar o olho sem
 * competir com as cartas.
 */
export function TurnArrow({
  direction = 'down',
  className = '',
}: {
  direction?: 'down' | 'right';
  className?: string;
}) {
  const desce = direction === 'down';
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 14 10"
      width={14}
      height={10}
      className={`shrink-0 ${className}`}
      style={desce ? undefined : { rotate: '-90deg' }}
      animate={desce ? { y: [0, 4, 0] } : { x: [0, 4, 0] }}
      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      <path d="M7 10 0 0h14z" fill="var(--color-lampada)" />
    </motion.svg>
  );
}
