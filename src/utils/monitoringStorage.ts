import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { MonitoredScenario, RiskStatus } from '../types/simulation';

// # aqui eu fiz a chave do localStorage para salvar os cenários monitorados e seu histórico
const STORAGE_KEY = 'ccq_monitored_scenarios_v1';

// ## aqui eu fiz os metadados visuais (cor, ícone e texto) de cada status de risco até a Zona Segura
export const RISK_STATUS_META: Record<
  RiskStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    textClass: string;
    dotColor: string;
    Icon: typeof AlertTriangle;
  }
> = {
  grau_3: {
    label: 'Grau 3 - Risco Crítico',
    shortLabel: 'Grau 3 · Crítico',
    badgeClass: 'bg-red-50 border-red-200 text-[#B91C1C]',
    textClass: 'text-[#B91C1C]',
    dotColor: '#B91C1C',
    Icon: ShieldAlert,
  },
  grau_2: {
    label: 'Grau 2 - Atenção',
    shortLabel: 'Grau 2 · Atenção',
    badgeClass: 'bg-orange-50 border-orange-200 text-[#C2410C]',
    textClass: 'text-[#C2410C]',
    dotColor: '#EA580C',
    Icon: AlertTriangle,
  },
  grau_1: {
    label: 'Grau 1 - Controlado',
    shortLabel: 'Grau 1 · Controlado',
    badgeClass: 'bg-[#F0F4F8] border-[#BCCCDC] text-[#102A43]',
    textClass: 'text-[#102A43]',
    dotColor: '#102A43',
    Icon: ShieldCheck,
  },
  zona_segura: {
    label: 'Zona Segura',
    shortLabel: 'Zona Segura',
    badgeClass: 'bg-emerald-50 border-emerald-200 text-[#047857]',
    textClass: 'text-[#047857]',
    dotColor: '#047857',
    Icon: CheckCircle2,
  },
};

// ## aqui eu fiz a leitura segura dos cenários salvos no localStorage
export function loadMonitoredScenarios(): MonitoredScenario[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MonitoredScenario[]) : [];
  } catch {
    return [];
  }
}

// ## aqui eu fiz a gravação da lista atualizada de acompanhamentos no localStorage
export function saveMonitoredScenarios(scenarios: MonitoredScenario[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

// ## aqui eu fiz a formatação curta de data em português para os marcos da linha do tempo
export function formatShortDatePt(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
}
