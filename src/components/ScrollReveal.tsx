import type { ReactNode } from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';

const motionClass = { hidden: '', visible: 'is-visible', leaving: 'is-visible is-leaving' };

export function ScrollReveal({ children, className = '', delayMs = 0 }: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const { ref, phase, edge, clearEdge } = useScrollReveal();
  return (
    <div
      ref={ref}
      className={`reveal ${motionClass[phase]} ${className}`}
      data-reveal-edge={edge}
      onTransitionEnd={event => {
        if (edge && event.target === event.currentTarget && phase === 'visible' &&
          (event.propertyName === 'filter' || event.propertyName === 'opacity')) {
          clearEdge();
        }
      }}
      style={{ transitionDelay: phase === 'visible' ? `${delayMs}ms` : undefined }}
    >
      {children}
    </div>
  );
}
