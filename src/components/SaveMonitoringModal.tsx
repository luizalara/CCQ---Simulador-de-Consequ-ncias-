import React, { useEffect, useState } from 'react';
import { BookmarkCheck, CalendarClock, Loader2, X, AlertCircle } from 'lucide-react';
import type { TimeframeOption } from '../types/simulation';

interface SaveMonitoringModalProps {
  isOpen: boolean;
  defaultTitle: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (titulo: string, prazoEstimado: TimeframeOption) => void;
}

const TIMEFRAME_OPTIONS: TimeframeOption[] = ['3 meses', '6 meses', '1 ano'];

// # aqui eu fiz o modal para nomear o cenário e escolher o prazo antes de gerar o Plano de Ação
export function SaveMonitoringModal({
  isOpen,
  defaultTitle,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: SaveMonitoringModalProps) {
  const [titulo, setTitulo] = useState(defaultTitle);
  const [prazo, setPrazo] = useState<TimeframeOption>('6 meses');

  useEffect(() => {
    if (isOpen) {
      setTitulo(defaultTitle);
    }
  }, [isOpen, defaultTitle]);

  useEffect(() => {
    if (!isOpen || isSubmitting) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = titulo.trim() || defaultTitle;
    onConfirm(cleanTitle, prazo);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-monitoring-title"
    >
      <div
        className="fixed inset-0 bg-[#0B1F3A]/45 backdrop-blur-[1px]"
        onClick={() => !isSubmitting && onClose()}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-[#D9E2EC] shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#D9E2EC]">
          <div>
            <h2
              id="save-monitoring-title"
              className="font-display text-lg font-bold text-[#0B1F3A]"
            >
              Salvar para Acompanhamento
            </h2>
            <p className="text-xs text-[#486581] mt-0.5">
              A IA definirá o índice inicial de risco e criará um Plano de Ação prático para o período.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-1.5 -mr-1.5 rounded-lg text-[#486581] hover:text-[#0B1F3A] hover:bg-[#F0F4F8] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label
              htmlFor="monitoring-scenario-title"
              className="block text-xs font-semibold text-[#102A43] mb-1.5"
            >
              Nome do cenário monitorado
            </label>
            <input
              id="monitoring-scenario-title"
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              maxLength={180}
              disabled={isSubmitting}
              placeholder="Ex.: Contratação de funcionário - Risco Grau 3"
              className="w-full rounded-xl border border-[#D9E2EC] bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] placeholder:text-[#829AB1] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15"
            />
          </div>

          {/* ## aqui eu fiz os botões para selecionar o prazo estimado de acompanhamento */}
          <div>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#102A43] mb-2">
              <CalendarClock className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>Prazo estimado para redução do risco</span>
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {TIMEFRAME_OPTIONS.map((option) => {
                const active = prazo === option;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setPrazo(option)}
                    className={`px-3 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-orange-50 border-[#EA580C] text-[#C2410C]'
                        : 'bg-white border-[#D9E2EC] text-[#334E68] hover:border-[#EA580C]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E6EDF5]">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#D9E2EC] bg-white text-xs sm:text-sm font-semibold text-[#334E68] hover:text-[#0B1F3A] transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !titulo.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] text-white text-xs sm:text-sm font-semibold hover:bg-[#9A3412] disabled:bg-[#E6EDF5] disabled:text-[#829AB1] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Gerando Plano de Ação...</span>
                </>
              ) : (
                <>
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Iniciar Acompanhamento</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
