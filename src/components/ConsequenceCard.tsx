import { AlertTriangle, TrendingUp, MinusCircle, ChevronRight } from 'lucide-react';
import type { ConsequenceNode, ImpactType } from '../types/simulation';

interface ConsequenceCardProps {
  node: ConsequenceNode;
  isSelected: boolean;
  isDimmed?: boolean;
  variant?: 'default' | 'simplified';
  onSelect: (node: ConsequenceNode) => void;
  cardRef?: (el: HTMLButtonElement | null) => void;
}

// # aqui eu fiz o mapeamento visual de cada impacto (negativo, positivo e neutro) com ícone, cor e rótulos
export const IMPACT_META: Record<
  ImpactType,
  {
    label: string;
    shortLabel: string;
    simplifiedLabel: string;
    textClass: string;
    Icon: typeof AlertTriangle;
  }
> = {
  negativo: {
    label: 'Negativo · Risco',
    shortLabel: 'Risco',
    simplifiedLabel: 'Negativo',
    textClass: 'text-[#B91C1C]',
    Icon: AlertTriangle,
  },
  positivo: {
    label: 'Positivo · Oportunidade',
    shortLabel: 'Oportunidade',
    simplifiedLabel: 'Positivo',
    textClass: 'text-[#047857]',
    Icon: TrendingUp,
  },
  neutro: {
    label: 'Neutro · Atenção',
    shortLabel: 'Atenção',
    simplifiedLabel: 'Neutro',
    textClass: 'text-[#C2410C]',
    Icon: MinusCircle,
  },
};

// ## aqui eu fiz o card clicável que funciona tanto na Cascata Simplificada quanto na Cadeia Causal
export function ConsequenceCard({
  node,
  isSelected,
  isDimmed = false,
  variant = 'default',
  onSelect,
  cardRef,
}: ConsequenceCardProps) {
  const impact = IMPACT_META[node.impacto];
  const ImpactIcon = impact.Icon;

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={() => onSelect(node)}
      aria-pressed={isSelected}
      className={`group relative w-full text-left rounded-xl p-3.5 sm:p-4 border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 ${
        isSelected
          ? 'bg-white border-[#EA580C] ring-2 ring-[#EA580C]/15'
          : 'bg-white border-[#D9E2EC] hover:border-[#EA580C]'
      } ${isDimmed ? 'opacity-25 hover:opacity-75' : 'opacity-100'}`}
    >
      {/* ## aqui eu fiz o topo do card mostrando a área (no modo detalhado) e o indicador de impacto */}
      <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          {variant === 'default' && (
            <>
              <span className="font-semibold text-[#334E68] truncate">{node.area}</span>
              <span className="text-[#BCCCDC]" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span
            className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 ${impact.textClass}`}
          >
            <ImpactIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{variant === 'simplified' ? impact.simplifiedLabel : impact.shortLabel}</span>
          </span>
        </div>
        <ChevronRight
          className="w-3.5 h-3.5 text-[#829AB1] group-hover:text-[#EA580C] group-hover:translate-x-0.5 transition-all shrink-0"
          aria-hidden="true"
        />
      </div>

      <h3 className="font-display text-sm font-semibold text-[#0B1F3A] leading-snug">
        {node.titulo}
      </h3>
    </button>
  );
}
