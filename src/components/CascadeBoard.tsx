import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  BookmarkPlus,
  Eye,
  FileSpreadsheet,
  GitBranch,
  LayoutGrid,
  Layers,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import type { ConsequenceNode, SimulationSnapshot } from '../types/simulation';
import { ConsequenceCard, IMPACT_META } from './ConsequenceCard';

interface CascadeBoardProps {
  snapshot: SimulationSnapshot;
  originalSnapshot: SimulationSnapshot | null;
  cleanMode: boolean;
  onToggleCleanMode: () => void;
  onSaveForMonitoring: () => void;
  onRemoveAction: (actionId: string) => void;
  onRestoreOriginal: () => void;
  selectedNode: ConsequenceNode | null;
  onSelectNode: (node: ConsequenceNode) => void;
}

interface SvgLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  highlighted: boolean;
  dimmed: boolean;
}

type ViewMode = 'simplified' | 'causal';

// # aqui eu fiz as definições das 3 colunas de profundidade do efeito dominó
const COLUMNS: Array<{ grau: 1 | 2 | 3; label: string; subtitle: string }> = [
  { grau: 1, label: '1º Grau', subtitle: 'Impacto Imediato' },
  { grau: 2, label: '2º Grau', subtitle: 'Consequência Direta' },
  { grau: 3, label: '3º Grau', subtitle: 'Efeito Sistêmico' },
];

export function CascadeBoard({
  snapshot,
  originalSnapshot,
  cleanMode,
  onToggleCleanMode,
  onSaveForMonitoring,
  onRemoveAction,
  onRestoreOriginal,
  selectedNode,
  onSelectNode,
}: CascadeBoardProps) {
  const { resultado, acoesAplicadas, anexoNome } = snapshot;
  // ## aqui eu fiz a Cascata Simplificada como visualização padrão para gestores
  const [viewMode, setViewMode] = useState<ViewMode>('simplified');
  const [selectedArea, setSelectedArea] = useState<string>('ALL');
  const [lines, setLines] = useState<SvgLine[]>([]);
  const [svgBounds, setSvgBounds] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const setNodeRef = useCallback((id: string) => {
    return (el: HTMLButtonElement | null) => {
      if (el) {
        nodeRefs.current.set(id, el);
      } else {
        nodeRefs.current.delete(id);
      }
    };
  }, []);

  useEffect(() => {
    if (selectedArea !== 'ALL' && !resultado.areas.includes(selectedArea)) {
      setSelectedArea('ALL');
    }
  }, [resultado.areas, selectedArea]);

  // ## aqui eu fiz o filtro de área considerando que na Visualização Limpa todas as áreas aparecem
  const effectiveArea = cleanMode ? 'ALL' : selectedArea;

  const matchingNodeIds = useMemo(() => {
    if (effectiveArea === 'ALL') return new Set(resultado.nos.map((n) => n.id));
    return new Set(resultado.nos.filter((n) => n.area === effectiveArea).map((n) => n.id));
  }, [resultado.nos, effectiveArea]);

  const visibleAreas = useMemo(() => {
    if (effectiveArea === 'ALL') return resultado.areas;
    return resultado.areas.filter((a) => a === effectiveArea);
  }, [resultado.areas, effectiveArea]);

  // # aqui eu fiz o cálculo das linhas curvas SVG que ligam um grau ao outro na Cadeia Causal
  const computeLines = useCallback(() => {
    if (viewMode !== 'causal') {
      setLines([]);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    setSvgBounds({ width: containerRect.width, height: containerRect.height });

    const nextLines: SvgLine[] = [];

    for (const edge of resultado.conexoes) {
      const sourceEl =
        edge.origem === 'origem' ? originRef.current : nodeRefs.current.get(edge.origem);
      const targetEl = nodeRefs.current.get(edge.destino);

      if (!sourceEl || !targetEl) continue;

      const sRect = sourceEl.getBoundingClientRect();
      const tRect = targetEl.getBoundingClientRect();

      const x1 = sRect.right - containerRect.left;
      const y1 = sRect.top + sRect.height / 2 - containerRect.top;
      const x2 = tRect.left - containerRect.left;
      const y2 = tRect.top + tRect.height / 2 - containerRect.top;

      if (x2 <= x1 + 8) continue;

      const isAreaFiltered = effectiveArea !== 'ALL';
      const touchesMatchingNode =
        matchingNodeIds.has(edge.destino) ||
        (edge.origem !== 'origem' && matchingNodeIds.has(edge.origem));

      const touchesSelectedNode =
        Boolean(selectedNode) &&
        (edge.origem === selectedNode?.id || edge.destino === selectedNode?.id);

      const highlighted = touchesSelectedNode || (isAreaFiltered && matchingNodeIds.has(edge.destino));
      const dimmed = isAreaFiltered && !touchesMatchingNode;

      nextLines.push({
        id: `${edge.origem}-${edge.destino}`,
        x1,
        y1,
        x2,
        y2,
        highlighted,
        dimmed,
      });
    }

    setLines(nextLines);
  }, [viewMode, resultado.conexoes, effectiveArea, matchingNodeIds, selectedNode]);

  useLayoutEffect(() => {
    computeLines();
    if (viewMode !== 'causal') return;
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      computeLines();
    });
    observer.observe(container);
    window.addEventListener('resize', computeLines);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', computeLines);
    };
  }, [computeLines, viewMode]);

  const riskComparison = useMemo(() => {
    if (!originalSnapshot || acoesAplicadas.length === 0) return null;
    const beforeRisks = originalSnapshot.resultado.nos.filter((n) => n.impacto === 'negativo').length;
    const afterRisks = resultado.nos.filter((n) => n.impacto === 'negativo').length;
    const beforeOpportunities = originalSnapshot.resultado.nos.filter(
      (n) => n.impacto === 'positivo'
    ).length;
    const afterOpportunities = resultado.nos.filter((n) => n.impacto === 'positivo').length;
    return { beforeRisks, afterRisks, beforeOpportunities, afterOpportunities };
  }, [originalSnapshot, acoesAplicadas.length, resultado.nos]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* # aqui eu fiz o bloco de resumo financeiro rápido com os dados reais extraídos do documento */}
      {resultado.dados_documento && resultado.dados_documento.length > 0 && (
        <section
          aria-labelledby="extracted-doc-heading"
          className="p-4 sm:p-5 rounded-xl bg-white border border-[#D9E2EC] space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
              <h2 id="extracted-doc-heading" className="font-display text-sm font-bold text-[#0B1F3A]">
                Dados Extraídos do Documento
              </h2>
            </div>
            <div className="text-xs text-[#486581] tabular-nums">
              {anexoNome && <span>{anexoNome} · </span>}
              <span>
                {resultado.dados_documento.length}{' '}
                {resultado.dados_documento.length === 1 ? 'indicador' : 'indicadores'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {resultado.dados_documento.map((metric, idx) => (
              <div
                key={`${metric.rotulo}-${idx}`}
                className="rounded-lg bg-[#F8FAFC] border border-[#E6EDF5] px-3.5 py-2.5"
              >
                <span className="block text-[11px] font-medium text-[#486581] truncate mb-0.5">
                  {metric.rotulo}
                </span>
                <span className="block font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                  {metric.valor}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ## aqui eu fiz a faixa das contramedidas aplicadas comparando riscos e oportunidades antes e depois */}
      {acoesAplicadas.length > 0 && (
        <section
          aria-label="Contramedidas aplicadas"
          className="p-4 sm:p-5 rounded-xl bg-orange-50/75 border border-orange-200 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#0B1F3A]">
              <ShieldCheck className="w-5 h-5 text-[#C2410C] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold">
                Contramedidas ativas ({acoesAplicadas.length})
              </h2>
              {riskComparison && (
                <span className="hidden md:inline text-xs text-[#334E68] tabular-nums ml-2">
                  · Riscos: {riskComparison.beforeRisks} → {riskComparison.afterRisks} · Oportunidades:{' '}
                  {riskComparison.beforeOpportunities} → {riskComparison.afterOpportunities}
                </span>
              )}
            </div>

            {!cleanMode && (
              <button
                type="button"
                onClick={onRestoreOriginal}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-orange-300 text-xs font-semibold text-[#9A3412] hover:bg-orange-100/70 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Voltar ao cenário original</span>
              </button>
            )}
          </div>

          <ol className="space-y-2">
            {acoesAplicadas.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white border border-orange-200/80 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-semibold text-[#C2410C] mr-2 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="text-[#0B1F3A] font-medium">{item.acao}</span>
                  {item.noTitulo && (
                    <span className="block sm:inline text-xs text-[#486581] sm:ml-2">
                      (em resposta a “{item.noTitulo}”)
                    </span>
                  )}
                </div>

                {!cleanMode && (
                  <button
                    type="button"
                    onClick={() => onRemoveAction(item.id)}
                    aria-label={`Remover contramedida ${item.acao}`}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#486581] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remover</span>
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* # aqui eu fiz a barra de controles (troca de visão, filtro por área e Visualização Limpa) */}
      {!cleanMode && (
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#D9E2EC]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
            {/* View Mode Segmented Toggle */}
            <div className="inline-flex items-center gap-1 p-1 bg-[#F0F4F8] rounded-xl self-start">
              <button
                type="button"
                onClick={() => setViewMode('simplified')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] ${
                  viewMode === 'simplified'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-[#334E68] hover:text-[#0B1F3A]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Cascata Simplificada</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('causal')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] ${
                  viewMode === 'causal'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-[#334E68] hover:text-[#0B1F3A]'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Cadeia Causal</span>
              </button>
            </div>

            {/* Area Filter */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334E68] whitespace-nowrap shrink-0">
                <Layers className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Área:</span>
              </span>
              <div className="inline-flex items-center gap-1 p-1 bg-[#F0F4F8] rounded-xl">
                <button
                  type="button"
                  onClick={() => setSelectedArea('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] ${
                    selectedArea === 'ALL'
                      ? 'bg-white text-[#0B1F3A] shadow-xs'
                      : 'text-[#334E68] hover:text-[#0B1F3A]'
                  }`}
                >
                  Todas
                </button>
                {resultado.areas.map((area) => {
                  const active = selectedArea === area;
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => setSelectedArea(area)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] ${
                        active
                          ? 'bg-white text-[#0B1F3A] shadow-xs'
                          : 'text-[#334E68] hover:text-[#0B1F3A]'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between xl:justify-end gap-4">
            {/* High-Contrast Unboxed Impact Legend */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {(['negativo', 'positivo', 'neutro'] as const).map((type) => {
                const meta = IMPACT_META[type];
                const Icon = meta.Icon;
                return (
                  <span key={type} className={`inline-flex items-center gap-1.5 font-semibold ${meta.textClass}`}>
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{viewMode === 'simplified' ? meta.simplifiedLabel : meta.label}</span>
                  </span>
                );
              })}
            </div>

            {/* ## aqui eu fiz o botão para salvar a simulação atual no acompanhamento contínuo */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onSaveForMonitoring}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C2410C] text-white text-xs font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Salvar para Acompanhamento</span>
              </button>

              <button
                type="button"
                onClick={onToggleCleanMode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D9E2EC] bg-white text-xs font-semibold text-[#0B1F3A] hover:border-[#EA580C] hover:text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                <Eye className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Visualização Limpa</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* # aqui eu fiz a Cascata Simplificada por área e por grau mantendo detalhes ocultos até o clique */}
      {viewMode === 'simplified' ? (
        <div className="space-y-5">
          {/* Concise Initial Scenario Anchor */}
          <div className="rounded-xl bg-[#0B1F3A] text-white px-5 py-4 border border-[#0B1F3A] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="block text-xs font-semibold text-orange-400 mb-1">
                {acoesAplicadas.length > 0
                  ? `Cenário Inicial + ${acoesAplicadas.length} ${
                      acoesAplicadas.length === 1 ? 'contramedida' : 'contramedidas'
                    }`
                  : 'Cenário Inicial'}
              </span>
              <p className="font-display text-sm sm:text-base font-semibold leading-snug text-white">
                {resultado.cenario_resumo}
              </p>
            </div>
          </div>

          {/* Desktop Column Headers */}
          <div className="hidden md:grid md:grid-cols-[180px_1fr_1fr_1fr] gap-4 px-1 pb-2 border-b border-[#D9E2EC]">
            <div className="text-xs font-semibold text-[#486581] self-end">Área impactada</div>
            {COLUMNS.map((col) => (
              <div key={col.grau}>
                <div className="text-xs font-medium text-[#486581]">{col.subtitle}</div>
                <h2 className="font-display text-sm font-bold text-[#0B1F3A]">{col.label}</h2>
              </div>
            ))}
          </div>

          {/* Area Swimlanes */}
          <div className="space-y-4">
            {visibleAreas.map((area) => {
              const areaNodes = resultado.nos.filter((n) => n.area === area);
              return (
                <section
                  key={area}
                  aria-label={`Consequências em ${area}`}
                  className="rounded-2xl border border-[#D9E2EC] bg-[#F8FAFC]/70 p-4 md:grid md:grid-cols-[180px_1fr_1fr_1fr] md:gap-4 items-start space-y-4 md:space-y-0"
                >
                  {/* Area Title Cell */}
                  <div className="md:pr-2 pb-2 md:pb-0 border-b md:border-b-0 border-[#E6EDF5]">
                    <h3 className="font-display text-base font-bold text-[#0B1F3A]">{area}</h3>
                    <span className="text-xs text-[#486581] font-mono tabular-nums">
                      {areaNodes.length} {areaNodes.length === 1 ? 'impacto' : 'impactos'}
                    </span>
                  </div>

                  {/* 3 Degree Cells */}
                  {COLUMNS.map((col) => {
                    const cellNodes = areaNodes.filter((n) => n.grau === col.grau);
                    return (
                      <div key={col.grau} className="space-y-2.5">
                        <div className="md:hidden text-xs font-semibold text-[#486581]">
                          {col.label} · {col.subtitle}
                        </div>

                        {cellNodes.length > 0 ? (
                          <div className="space-y-2.5">
                            {cellNodes.map((node) => (
                              <ConsequenceCard
                                key={node.id}
                                node={node}
                                variant="simplified"
                                isSelected={selectedNode?.id === node.id}
                                onSelect={onSelectNode}
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="hidden md:flex items-center justify-center h-16 rounded-xl border border-dashed border-[#D9E2EC] text-xs text-[#829AB1]">
                            —
                          </div>
                        )}
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        /* ## aqui eu fiz a visualização alternativa de Cadeia Causal em 4 colunas com setas SVG */
        <div ref={containerRef} className="relative">
          <svg
            width={svgBounds.width}
            height={svgBounds.height}
            className="hidden lg:block pointer-events-none absolute inset-0 z-0 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="arrow-default"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#9FB3C8" />
              </marker>
              <marker
                id="arrow-highlight"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#EA580C" />
              </marker>
            </defs>

            {lines.map((line) => {
              const dx = Math.max(40, (line.x2 - line.x1) * 0.5);
              const pathD = `M ${line.x1} ${line.y1} C ${line.x1 + dx} ${line.y1}, ${line.x2 - dx} ${line.y2}, ${line.x2} ${line.y2}`;
              return (
                <path
                  key={line.id}
                  d={pathD}
                  fill="none"
                  stroke={line.highlighted ? '#EA580C' : '#BCCCDC'}
                  strokeWidth={line.highlighted ? 2 : 1.5}
                  opacity={line.dimmed ? 0.18 : 1}
                  markerEnd={line.highlighted ? 'url(#arrow-highlight)' : 'url(#arrow-default)'}
                  className="transition-opacity duration-150"
                />
              );
            })}
          </svg>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-10 items-start">
            <section aria-labelledby="col-origin-heading" className="space-y-3">
              <header className="pb-2 border-b border-[#D9E2EC]">
                <div className="text-xs font-medium text-[#486581]">Ponto de partida</div>
                <h2 id="col-origin-heading" className="font-display text-base font-bold text-[#0B1F3A]">
                  Cenário Inicial
                </h2>
              </header>

              <div
                ref={originRef}
                className="rounded-xl bg-[#0B1F3A] text-white p-5 border border-[#0B1F3A]"
              >
                <div className="text-xs font-semibold text-orange-400 mb-2">
                  {acoesAplicadas.length > 0
                    ? `Cenário + ${acoesAplicadas.length} ${
                        acoesAplicadas.length === 1 ? 'contramedida' : 'contramedidas'
                      }`
                    : 'Evento disparador'}
                </div>
                <p className="font-display text-sm font-semibold leading-relaxed text-white">
                  {resultado.cenario_resumo}
                </p>
              </div>

              <div className="flex lg:hidden justify-center pt-1 text-[#829AB1]" aria-hidden="true">
                <ArrowDown className="w-4 h-4" />
              </div>
            </section>

            {COLUMNS.map((col, colIdx) => {
              const columnNodes = resultado.nos.filter((n) => n.grau === col.grau);
              return (
                <section
                  key={col.grau}
                  aria-labelledby={`col-deg-${col.grau}-heading`}
                  className="space-y-3"
                >
                  <header className="pb-2 border-b border-[#D9E2EC]">
                    <div className="text-xs font-medium text-[#486581]">{col.subtitle}</div>
                    <h2
                      id={`col-deg-${col.grau}-heading`}
                      className="font-display text-base font-bold text-[#0B1F3A]"
                    >
                      {col.label}
                    </h2>
                  </header>

                  <div className="space-y-3">
                    {columnNodes.map((node) => {
                      const isSelected = selectedNode?.id === node.id;
                      const isDimmed = effectiveArea !== 'ALL' && node.area !== effectiveArea;

                      return (
                        <ConsequenceCard
                          key={node.id}
                          node={node}
                          variant="default"
                          isSelected={isSelected}
                          isDimmed={isDimmed}
                          onSelect={onSelectNode}
                          cardRef={setNodeRef(node.id)}
                        />
                      );
                    })}
                  </div>

                  {colIdx < COLUMNS.length - 1 && (
                    <div className="flex lg:hidden justify-center pt-1 text-[#829AB1]" aria-hidden="true">
                      <ArrowDown className="w-4 h-4" />
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {!cleanMode && (
        <p className="text-xs text-[#486581] pt-2">
          Clique em qualquer card para abrir a explicação completa, severidade, ação recomendada e simular contramedidas.
        </p>
      )}
    </div>
  );
}
