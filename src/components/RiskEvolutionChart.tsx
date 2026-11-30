import { useState } from 'react';
import type { MonitoringUpdateEntry } from '../types/simulation';
import { RISK_STATUS_META, formatShortDatePt } from '../utils/monitoringStorage';

interface RiskEvolutionChartProps {
  entries: MonitoringUpdateEntry[];
}

// # aqui eu fiz o gráfico SVG responsivo mostrando a queda do risco até a faixa verde da Zona Segura
export function RiskEvolutionChart({ entries }: RiskEvolutionChartProps) {
  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, entries.length - 1));

  if (entries.length === 0) {
    return null;
  }

  const safeIndex = Math.min(activeIndex, entries.length - 1);
  const activeEntry = entries[safeIndex];
  const activeMeta = RISK_STATUS_META[activeEntry.status];

  // ## aqui eu fiz as dimensões internas do viewBox SVG para o gráfico ficar nítido em qualquer tela
  const width = 760;
  const height = 280;
  const padLeft = 52;
  const padRight = 32;
  const padTop = 26;
  const padBottom = 46;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const scoreToY = (score: number) => {
    const clamped = Math.max(0, Math.min(100, score));
    return padTop + ((100 - clamped) / 100) * plotH;
  };

  const indexToX = (idx: number) => {
    if (entries.length === 1) return padLeft + plotW / 2;
    return padLeft + (idx / (entries.length - 1)) * plotW;
  };

  const safeZoneTopY = scoreToY(25);
  const safeZoneBottomY = scoreToY(0);
  const safeZoneHeight = safeZoneBottomY - safeZoneTopY;

  const points = entries.map((entry, idx) => ({
    x: indexToX(idx),
    y: scoreToY(entry.pontuacaoRisco),
    entry,
    idx,
  }));

  const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x.toFixed(1)} ${safeZoneBottomY.toFixed(1)} ` +
        points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
        ` L ${points[points.length - 1].x.toFixed(1)} ${safeZoneBottomY.toFixed(1)} Z`
      : '';

  const gridLevels = [
    { value: 100, label: '100' },
    { value: 75, label: '75' },
    { value: 50, label: '50' },
    { value: 25, label: '25' },
    { value: 0, label: '0' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            Evolução do Índice de Risco
          </h2>
          <p className="text-xs text-[#486581]">
            Acompanhe a trajetória da pontuação de risco (0–100) até atingir a faixa verde da Zona Segura.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-[#334E68]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#ECFDF5] border border-[#047857]/40 inline-block" />
            <span>Zona Segura (0–25)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0B1F3A] inline-block" />
            <span>Curva de risco</span>
          </span>
        </div>
      </div>

      {/* ## aqui eu fiz o container SVG com a faixa verde na base e os pontos clicáveis */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Gráfico de linha da evolução do risco até a Zona Segura"
          className="w-full min-w-[520px] h-auto select-none"
        >
          <defs>
            <linearGradient id="riskLineAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EA580C" stopOpacity="0.16" />
              <stop offset="75%" stopColor="#0B1F3A" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* ## aqui eu fiz a faixa verde inferior representando a Zona Segura (0 a 25 pontos) */}
          <rect
            x={padLeft}
            y={safeZoneTopY}
            width={plotW}
            height={safeZoneHeight}
            fill="#ECFDF5"
          />
          <line
            x1={padLeft}
            y1={safeZoneTopY}
            x2={padLeft + plotW}
            y2={safeZoneTopY}
            stroke="#047857"
            strokeWidth="1.25"
            strokeDasharray="5 4"
            opacity="0.7"
          />
          <text
            x={padLeft + plotW - 8}
            y={safeZoneTopY + 16}
            textAnchor="end"
            fill="#047857"
            fontSize="11"
            fontWeight="600"
            fontFamily="DM Sans, sans-serif"
          >
            ZONA SEGURA (≤ 25)
          </text>

          {/* Linhas de grade horizontais e rótulos do eixo Y */}
          {gridLevels.map((lvl) => {
            const y = scoreToY(lvl.value);
            return (
              <g key={lvl.value}>
                {lvl.value !== 25 && (
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={padLeft + plotW}
                    y2={y}
                    stroke={lvl.value === 0 ? '#BCCCDC' : '#E6EDF5'}
                    strokeWidth="1"
                  />
                )}
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="#486581"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {lvl.label}
                </text>
              </g>
            );
          })}

          {/* Preenchimento suave sob a curva */}
          {areaPath && <path d={areaPath} fill="url(#riskLineAreaGrad)" />}

          {/* Linha principal ligando todas as atualizações */}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#0B1F3A"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          )}

          {/* Pontos interativos de cada marco */}
          {points.map((pt) => {
            const meta = RISK_STATUS_META[pt.entry.status];
            const isActive = pt.idx === safeIndex;
            const showLabel =
              pt.entry.rotulo.length <= 16 ? pt.entry.rotulo : `${pt.entry.rotulo.slice(0, 14)}…`;

            return (
              <g
                key={pt.entry.id}
                onMouseEnter={() => setActiveIndex(pt.idx)}
                onClick={() => setActiveIndex(pt.idx)}
                className="cursor-pointer"
              >
                {isActive && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="11"
                    fill={meta.dotColor}
                    opacity="0.14"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 6 : 5}
                  fill="#FFFFFF"
                  stroke={meta.dotColor}
                  strokeWidth="3"
                />
                <text
                  x={pt.x}
                  y={pt.y - 12}
                  textAnchor="middle"
                  fill="#0B1F3A"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {pt.entry.pontuacaoRisco}
                </text>
                <text
                  x={pt.x}
                  y={height - 16}
                  textAnchor="middle"
                  fill={isActive ? '#0B1F3A' : '#486581'}
                  fontSize="11"
                  fontWeight={isActive ? '600' : '400'}
                  fontFamily="DM Sans, sans-serif"
                >
                  {showLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* ## aqui eu fiz o resumo rápido do ponto selecionado no gráfico */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#F8FAFC] border border-[#E6EDF5] text-xs">
        <div className="flex items-center gap-2 text-[#0B1F3A]">
          <span className="font-semibold">{activeEntry.rotulo}</span>
          <span className="text-[#829AB1]" aria-hidden="true">
            ·
          </span>
          <span className={`font-semibold ${activeMeta.textClass}`}>{activeMeta.label}</span>
          <span className="text-[#829AB1]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono font-semibold tabular-nums">
            Risco {activeEntry.pontuacaoRisco}/100
          </span>
        </div>
        <span className="text-[#486581] tabular-nums">{formatShortDatePt(activeEntry.dataIso)}</span>
      </div>
    </div>
  );
}
