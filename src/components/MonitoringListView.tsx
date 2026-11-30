import { useState } from 'react';
import { ArrowRight, CalendarClock, Plus, Trash2, TrendingDown } from 'lucide-react';
import type { MonitoredScenario, RiskStatus } from '../types/simulation';
import { RISK_STATUS_META, formatShortDatePt } from '../utils/monitoringStorage';

interface MonitoringListViewProps {
  scenarios: MonitoredScenario[];
  onOpenScenario: (scenarioId: string) => void;
  onDeleteScenario: (scenarioId: string) => void;
  onGoToSimulator: () => void;
}

type StatusFilter = 'ALL' | RiskStatus;

// # aqui eu fiz a tela Meus Acompanhamentos listando todos os cenários salvos e seus selos de status
export function MonitoringListView({
  scenarios,
  onOpenScenario,
  onDeleteScenario,
  onGoToSimulator,
}: MonitoringListViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const filtered = scenarios.filter((item) =>
    statusFilter === 'ALL' ? true : item.statusAtual === statusFilter
  );

  const safeCount = scenarios.filter((s) => s.statusAtual === 'zona_segura').length;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#D9E2EC]">
        <div>
          <h1
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]"
            style={{ textWrap: 'balance' }}
          >
            Meus Acompanhamentos
          </h1>
          <p className="text-sm text-[#334E68] mt-1">
            Monitore a evolução dos seus cenários salvos com atualizações periódicas até entrar na Zona Segura.
          </p>
        </div>

        {scenarios.length > 0 && (
          <div className="flex items-center gap-4 text-xs text-[#486581] tabular-nums shrink-0">
            <span>
              <strong className="text-[#0B1F3A]">{scenarios.length}</strong>{' '}
              {scenarios.length === 1 ? 'cenário ativo' : 'cenários salvos'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#047857]">{safeCount}</strong> na Zona Segura
            </span>
          </div>
        )}
      </div>

      {/* ## aqui eu fiz os filtros rápidos por status atual */}
      {scenarios.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F0F4F8] rounded-xl">
            {(
              [
                { id: 'ALL', label: 'Todos' },
                { id: 'grau_3', label: 'Grau 3 - Crítico' },
                { id: 'grau_2', label: 'Grau 2 - Atenção' },
                { id: 'grau_1', label: 'Grau 1 - Controlado' },
                { id: 'zona_segura', label: 'Zona Segura' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-[#334E68] hover:text-[#0B1F3A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Estado vazio quando ainda não há cenários salvos */}
      {scenarios.length === 0 ? (
        <div className="rounded-2xl border border-[#D9E2EC] bg-[#F8FAFC] p-10 text-center max-w-xl mx-auto">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-orange-50 border border-orange-200 text-[#EA580C] mb-4">
            <TrendingDown className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-2">
            Nenhum cenário em acompanhamento ainda
          </h2>
          <p className="text-sm text-[#334E68] leading-relaxed mb-6">
            Faça uma simulação no CCQ AI e clique em <strong>“Salvar para Acompanhamento”</strong> nos
            resultados para gerar um Plano de Ação e acompanhar a queda do risco ao longo do tempo.
          </p>
          <button
            type="button"
            onClick={onGoToSimulator}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] text-white text-sm font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Ir para o Simulador</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#D9E2EC] bg-[#F8FAFC] p-8 text-center">
          <p className="text-sm text-[#334E68]">
            Nenhum acompanhamento encontrado com este filtro de status.
          </p>
        </div>
      ) : (
        /* ## aqui eu fiz a grade de cards listando cada cenário salvo com pontuação e evolução */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const meta = RISK_STATUS_META[item.statusAtual];
            const StatusIcon = meta.Icon;
            const completedSteps = item.planoAcao.filter((s) => s.concluida).length;
            const initialScore = item.historico[0]?.pontuacaoRisco ?? item.pontuacaoAtual;
            const delta = item.pontuacaoAtual - initialScore;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#D9E2EC] bg-white p-5 hover:border-[#EA580C] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${meta.badgeClass}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => onDeleteScenario(item.id)}
                      aria-label={`Excluir acompanhamento ${item.titulo}`}
                      className="p-1.5 rounded-lg text-[#829AB1] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B1F3A] leading-snug line-clamp-2">
                      {item.titulo}
                    </h2>
                    <p className="text-xs text-[#486581] mt-1 line-clamp-2 leading-relaxed">
                      {item.cenarioResumo}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E6EDF5] text-xs">
                    <div>
                      <span className="block text-[11px] text-[#486581]">Risco atual</span>
                      <span className="font-mono font-bold text-sm text-[#0B1F3A] tabular-nums">
                        {item.pontuacaoAtual}/100
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#486581]">Variação</span>
                      <span
                        className={`font-mono font-semibold text-sm tabular-nums ${
                          delta < 0
                            ? 'text-[#047857]'
                            : delta > 0
                              ? 'text-[#B91C1C]'
                              : 'text-[#334E68]'
                        }`}
                      >
                        {delta > 0 ? `+${delta}` : delta} pts
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#486581]">Plano</span>
                      <span className="font-mono font-semibold text-sm text-[#0B1F3A] tabular-nums">
                        {completedSteps}/{item.planoAcao.length}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E6EDF5] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-[#486581] tabular-nums">
                    <CalendarClock className="w-3.5 h-3.5 text-[#829AB1]" aria-hidden="true" />
                    <span>{item.prazoEstimado}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDatePt(item.atualizadoEm)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenScenario(item.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:text-[#9A3412] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Acompanhar</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
