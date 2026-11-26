import { useEffect } from 'react';
import { X, ArrowRight, ShieldCheck, RefreshCw, Check } from 'lucide-react';
import type { AppliedAction, ConsequenceNode, SeverityLevel } from '../types/simulation';
import { IMPACT_META } from './ConsequenceCard';

interface NodeDetailDrawerProps {
  node: ConsequenceNode | null;
  acoesAplicadas: AppliedAction[];
  onClose: () => void;
  onApplyCountermeasure: (node: ConsequenceNode) => void;
  isSimulating: boolean;
}

// # aqui eu fiz os rótulos dos 3 graus e das severidades para mostrar dentro da gaveta lateral
const DEGREE_LABELS: Record<1 | 2 | 3, string> = {
  1: '1º Grau · Impacto Imediato',
  2: '2º Grau · Consequência Direta',
  3: '3º Grau · Efeito Sistêmico',
};

const SEVERITY_META: Record<SeverityLevel, { label: string; textClass: string }> = {
  alta: { label: 'Alta', textClass: 'text-[#B91C1C]' },
  media: { label: 'Média', textClass: 'text-[#C2410C]' },
  baixa: { label: 'Baixa', textClass: 'text-[#102A43]' },
};

export function NodeDetailDrawer({
  node,
  acoesAplicadas,
  onClose,
  onApplyCountermeasure,
  isSimulating,
}: NodeDetailDrawerProps) {
  // ## aqui eu fiz o atalho da tecla ESC para fechar o painel de detalhes rapidamente
  useEffect(() => {
    if (!node) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [node, onClose]);

  if (!node) return null;

  const impact = IMPACT_META[node.impacto];
  const ImpactIcon = impact.Icon;
  const severity = SEVERITY_META[node.severidade];

  const isAlreadyApplied = acoesAplicadas.some(
    (a) => a.acao.toLowerCase() === node.acao_recomendada.trim().toLowerCase()
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-node-title"
    >
      <div
        className="fixed inset-0 bg-[#0B1F3A]/40 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-lg bg-white h-full border-l border-[#D9E2EC] flex flex-col shadow-xl">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#D9E2EC]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#486581] mb-1.5">
              <span className="font-semibold text-[#102A43]">{DEGREE_LABELS[node.grau]}</span>
              <span aria-hidden="true">·</span>
              <span>{node.area}</span>
            </div>
            <h2
              id="drawer-node-title"
              className="font-display text-xl font-bold text-[#0B1F3A] leading-snug"
            >
              {node.titulo}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel de detalhes"
            className="p-2 -mr-2 rounded-lg text-[#486581] hover:text-[#0B1F3A] hover:bg-[#F0F4F8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#D9E2EC]">
              <span className="block text-xs text-[#486581] mb-1">Impacto</span>
              <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${impact.textClass}`}>
                <ImpactIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{impact.label}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#D9E2EC]">
              <span className="block text-xs text-[#486581] mb-1">Nível de severidade</span>
              <span className={`text-sm font-semibold ${severity.textClass}`}>
                Severidade {severity.label}
              </span>
            </div>
          </div>

          {/* ## aqui eu fiz a explicação detalhada da consequência e a ação prática recomendada */}
          <section>
            <h3 className="text-xs font-semibold text-[#486581] mb-2">
              Explicação detalhada
            </h3>
            <p className="text-sm text-[#102A43] leading-relaxed">
              {node.explicacao}
            </p>
          </section>

          <section className="p-4 rounded-xl bg-orange-50/75 border border-orange-200">
            <div className="flex items-center gap-2 text-[#9A3412] font-semibold text-xs mb-2">
              <ShieldCheck className="w-4 h-4 text-[#C2410C] shrink-0" aria-hidden="true" />
              <span>
                {node.impacto === 'positivo'
                  ? 'Ação prática recomendada para potencializar o ganho'
                  : 'Ação prática recomendada para mitigar o risco'}
              </span>
            </div>
            <p className="text-sm text-[#0B1F3A] leading-relaxed font-medium">
              {node.acao_recomendada}
            </p>
          </section>
        </div>

        {/* ## aqui eu fiz o rodapé da gaveta com o botão para simular o cenário aplicando esta contramedida */}
        <div className="px-6 py-4 border-t border-[#D9E2EC] bg-[#F8FAFC]">
          {isAlreadyApplied ? (
            <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Esta ação já está aplicada na simulação atual</span>
            </div>
          ) : (
            <>
              <p className="text-xs text-[#334E68] mb-3">
                {acoesAplicadas.length > 0
                  ? `Esta ação será somada às ${acoesAplicadas.length} ${
                      acoesAplicadas.length === 1 ? 'contramedida ativa' : 'contramedidas ativas'
                    } para recalcular o desfecho.`
                  : 'Envie o cenário original com esta ação aplicada para recalcular o novo desfecho.'}
              </p>
              <button
                type="button"
                disabled={isSimulating}
                onClick={() => onApplyCountermeasure(node)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#C2410C] text-white text-sm font-semibold hover:bg-[#9A3412] disabled:bg-[#D9E2EC] disabled:text-[#829AB1] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Simular com esta ação aplicada</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
