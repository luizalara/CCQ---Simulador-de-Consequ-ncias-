import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Loader2,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import type { MonitoredScenario } from '../types/simulation';
import { RISK_STATUS_META, formatShortDatePt } from '../utils/monitoringStorage';
import { RiskEvolutionChart } from './RiskEvolutionChart';

interface MonitoredScenarioDetailProps {
  scenario: MonitoredScenario;
  isUpdating: boolean;
  updateError: string | null;
  onBack: () => void;
  onToggleStep: (scenarioId: string, stepId: string) => void;
  onSubmitUpdate: (scenarioId: string, updateText: string, customLabel?: string) => void;
  onDelete: (scenarioId: string) => void;
}

// # aqui eu fiz a tela detalhada do cenário acompanhado com gráfico, check-in, linha do tempo e plano de ação
export function MonitoredScenarioDetail({
  scenario,
  isUpdating,
  updateError,
  onBack,
  onToggleStep,
  onSubmitUpdate,
  onDelete,
}: MonitoredScenarioDetailProps) {
  const [updateText, setUpdateText] = useState('');
  const [customLabel, setCustomLabel] = useState('');

  const statusMeta = RISK_STATUS_META[scenario.statusAtual];
  const StatusIcon = statusMeta.Icon;

  const completedCount = scenario.planoAcao.filter((s) => s.concluida).length;
  const totalSteps = scenario.planoAcao.length;
  const nextAutoNumber = scenario.historico.length; // 0 = Início, 1 = Atualização 1...

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = updateText.trim();
    if (!trimmed || isUpdating) return;
    onSubmitUpdate(scenario.id, trimmed, customLabel.trim() || undefined);
    setUpdateText('');
    setCustomLabel('');
  };

  // ## aqui eu ordeno a linha do tempo do registro mais recente para o inicial (ou cronológico claro)
  const timelineEntries = [...scenario.historico].reverse();

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Navegação de volta e cabeçalho do cenário */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#D9E2EC]">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334E68] hover:text-[#C2410C] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voltar para Meus Acompanhamentos</span>
          </button>

          <h1
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]"
            style={{ textWrap: 'balance' }}
          >
            {scenario.titulo}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#486581]">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold ${statusMeta.badgeClass}`}
            >
              <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{statusMeta.label}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <CalendarClock className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>Prazo estimado: {scenario.prazoEstimado}</span>
            </span>

            <span aria-hidden="true">·</span>

            <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
              Risco atual: {scenario.pontuacaoAtual}/100
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDelete(scenario.id)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9E2EC] bg-white text-xs font-semibold text-[#486581] hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Excluir</span>
        </button>
      </div>

      {/* ## aqui eu fiz o banner verde de parecer final quando o cenário entra na Zona Segura */}
      {scenario.statusAtual === 'zona_segura' && scenario.parecerFinal && (
        <section
          aria-label="Parecer final de conclusão"
          className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex items-start gap-3.5"
        >
          <CheckCircle2 className="w-6 h-6 text-[#047857] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-[#065F46]">
              Cenário na Zona Segura — Parecer Final de Conclusão
            </h2>
            <p className="text-sm text-[#064E3B] leading-relaxed">{scenario.parecerFinal}</p>
          </div>
        </section>
      )}

      {/* # aqui eu fiz o bloco superior com o gráfico de evolução do risco */}
      <section className="rounded-2xl border border-[#D9E2EC] bg-white p-5 sm:p-6">
        <RiskEvolutionChart entries={scenario.historico} />
      </section>

      {/* Grade inferior: Check-in + Linha do Tempo (esquerda) e Plano de Ação (direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* ## aqui eu fiz o formulário para o usuário registrar novas atualizações ou dados */}
          <section className="rounded-2xl border border-[#D9E2EC] bg-white p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                Adicionar Atualização / Novo Dado
              </h2>
              <p className="text-xs text-[#486581] mt-0.5">
                Informe novidades do mês, resultados de vendas ou medidas executadas para a IA recalcular o risco.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label htmlFor="checkin-label" className="block text-[11px] font-semibold text-[#334E68] mb-1">
                    Marco (opcional)
                  </label>
                  <input
                    id="checkin-label"
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    disabled={isUpdating}
                    maxLength={30}
                    placeholder={`Atualização ${nextAutoNumber}`}
                    className="w-full rounded-xl border border-[#D9E2EC] bg-white px-3 py-2 text-xs text-[#0B1F3A] placeholder:text-[#829AB1] focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="checkin-text" className="block text-[11px] font-semibold text-[#334E68] mb-1">
                    O que mudou neste período?
                  </label>
                  <textarea
                    id="checkin-text"
                    rows={2}
                    value={updateText}
                    onChange={(e) => setUpdateText(e.target.value)}
                    disabled={isUpdating}
                    maxLength={1000}
                    placeholder="Ex.: Mês 2: Fechamos novo contrato, faturamento subiu 15% e reduzimos custos extras."
                    className="w-full resize-none rounded-xl border border-[#D9E2EC] bg-white px-3 py-2 text-sm text-[#0B1F3A] placeholder:text-[#829AB1] focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              {updateError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{updateError}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#486581] tabular-nums">
                  {updateText.length}/1000 caracteres
                </span>
                <button
                  type="submit"
                  disabled={!updateText.trim() || isUpdating}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C2410C] text-white text-xs sm:text-sm font-semibold hover:bg-[#9A3412] disabled:bg-[#E6EDF5] disabled:text-[#829AB1] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isUpdating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Reavaliando risco...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Registrar e Recalcular Risco</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* ## aqui eu fiz a linha do tempo comentada com o relato do usuário e a análise da IA em cada marco */}
          <section className="rounded-2xl border border-[#D9E2EC] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                Linha do Tempo Comentada
              </h2>
              <span className="text-xs text-[#486581] font-mono tabular-nums">
                {scenario.historico.length}{' '}
                {scenario.historico.length === 1 ? 'registro' : 'registros'}
              </span>
            </div>

            <ol className="divide-y divide-[#E6EDF5]">
              {timelineEntries.map((entry) => {
                const entryMeta = RISK_STATUS_META[entry.status];
                return (
                  <li
                    key={entry.id}
                    className="py-4 first:pt-1 last:pb-1 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-[#0B1F3A]">
                          {entry.rotulo}
                        </span>
                        <span aria-hidden="true" className="text-[#BCCCDC]">
                          ·
                        </span>
                        <span className={`font-semibold ${entryMeta.textClass}`}>
                          {entryMeta.shortLabel}
                        </span>
                        <span aria-hidden="true" className="text-[#BCCCDC]">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                          {entry.pontuacaoRisco}/100
                        </span>
                      </div>
                      <span className="text-[#486581] tabular-nums">
                        {formatShortDatePt(entry.dataIso)}
                      </span>
                    </div>

                    {entry.relatoUsuario && (
                      <p className="text-sm text-[#0B1F3A] font-medium leading-relaxed">
                        “{entry.relatoUsuario}”
                      </p>
                    )}

                    <p className="text-xs sm:text-sm text-[#334E68] leading-relaxed">
                      <strong className="text-[#C2410C]">Análise CCQ AI:</strong> {entry.analiseIa}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {/* # aqui eu fiz o checklist interativo do Plano de Ação Inicial salvo para este cenário */}
        <aside className="lg:col-span-5 rounded-2xl border border-[#D9E2EC] bg-white p-5 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E6EDF5]">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                Plano de Ação Inicial
              </h2>
              <p className="text-xs text-[#486581] mt-0.5">
                Etapas recomendadas para o prazo de {scenario.prazoEstimado}.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#C2410C] tabular-nums shrink-0">
              {completedCount}/{totalSteps} concluídas
            </span>
          </div>

          <ul className="divide-y divide-[#E6EDF5]">
            {scenario.planoAcao.map((step) => (
              <li key={step.id} className="py-1.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() => onToggleStep(scenario.id, step.id)}
                  className={`w-full text-left flex items-start gap-3 p-3 rounded-xl transition-colors cursor-pointer ${
                    step.concluida
                      ? 'bg-emerald-50/60'
                      : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  {step.concluida ? (
                    <CheckSquare className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Square className="w-4 h-4 text-[#829AB1] shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <span
                      className={`block text-sm font-semibold leading-snug ${
                        step.concluida ? 'line-through text-[#486581]' : 'text-[#0B1F3A]'
                      }`}
                    >
                      {step.titulo}
                    </span>
                    <span className="block text-xs text-[#334E68] mt-1 leading-relaxed">
                      {step.descricao}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          <div className="pt-3 border-t border-[#E6EDF5] text-xs text-[#486581] leading-relaxed">
            Marcar etapas concluídas ajuda a contextualizar suas próximas atualizações ao recalcular o risco.
          </div>
        </aside>
      </div>
    </div>
  );
}
