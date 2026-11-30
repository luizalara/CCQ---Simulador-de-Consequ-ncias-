import { useEffect, useState } from 'react';
import { Plus, AlertCircle, EyeOff } from 'lucide-react';
import type {
  AppliedAction,
  ConsequenceNode,
  DocumentAttachment,
  MonitoredScenario,
  MonitoringInitResponse,
  MonitoringUpdateEntry,
  MonitoringUpdateResponse,
  SimulationResult,
  SimulationSnapshot,
  TimeframeOption,
} from './types/simulation';
import { HomeScreen } from './components/HomeScreen';
import { LoadingCascade } from './components/LoadingCascade';
import { CascadeBoard } from './components/CascadeBoard';
import { NodeDetailDrawer } from './components/NodeDetailDrawer';
import { SaveMonitoringModal } from './components/SaveMonitoringModal';
import { MonitoringListView } from './components/MonitoringListView';
import { MonitoredScenarioDetail } from './components/MonitoredScenarioDetail';
import { loadMonitoredScenarios, saveMonitoredScenarios } from './utils/monitoringStorage';

type ViewState = 'home' | 'loading' | 'result' | 'monitoring' | 'monitoring-detail';

// # aqui eu fiz o controle principal das telas (início, carregamento, resultado e acompanhamentos)
export default function App() {
  const [viewState, setViewState] = useState<ViewState>('home');
  const [scenarioInput, setScenarioInput] = useState<string>('');
  const [attachment, setAttachment] = useState<DocumentAttachment | null>(null);
  const [loadingText, setLoadingText] = useState<string>('');
  const [loadingActionCount, setLoadingActionCount] = useState<number>(0);

  const [vagueMessage, setVagueMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // ## aqui eu fiz o histórico do cenário original, o atual com contramedidas, o nó aberto e a visualização limpa
  const [originalSnapshot, setOriginalSnapshot] = useState<SimulationSnapshot | null>(null);
  const [currentSnapshot, setCurrentSnapshot] = useState<SimulationSnapshot | null>(null);
  const [selectedNode, setSelectedNode] = useState<ConsequenceNode | null>(null);
  const [cleanMode, setCleanMode] = useState<boolean>(false);

  // # aqui eu fiz os estados do módulo de Acompanhamento Contínuo persistidos no localStorage
  const [monitoredScenarios, setMonitoredScenarios] = useState<MonitoredScenario[]>(() =>
    loadMonitoredScenarios()
  );
  const [activeMonitoringId, setActiveMonitoringId] = useState<string | null>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState<boolean>(false);
  const [isSavingMonitoring, setIsSavingMonitoring] = useState<boolean>(false);
  const [saveMonitoringError, setSaveMonitoringError] = useState<string | null>(null);
  const [isUpdatingMonitoring, setIsUpdatingMonitoring] = useState<boolean>(false);
  const [updateMonitoringError, setUpdateMonitoringError] = useState<string | null>(null);

  useEffect(() => {
    saveMonitoredScenarios(monitoredScenarios);
  }, [monitoredScenarios]);

  // # aqui eu fiz a chamada para o backend /api/simulate enviando texto, contramedidas e anexo
  const runSimulation = async (
    cenario: string,
    acoesAplicadas: AppliedAction[],
    anexo: DocumentAttachment | null
  ) => {
    const trimmedScenario = cenario.trim();
    if (!trimmedScenario && !anexo) return;

    setVagueMessage(null);
    setErrorMessage(null);
    setLoadingText(
      trimmedScenario || (anexo ? `Analisando documento: ${anexo.name}` : '')
    );
    setLoadingActionCount(acoesAplicadas.length);
    setSelectedNode(null);
    setViewState('loading');

    try {
      const response = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cenario: trimmedScenario,
          acoesAplicadas,
          anexo,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || 'Erro ao comunicar com o servidor de simulação.');
      }

      const result = data as SimulationResult;

      if (result.erro) {
        setVagueMessage(result.erro);
        setViewState('home');
        return;
      }

      const snapshot: SimulationSnapshot = {
        cenarioOriginal: trimmedScenario || (anexo ? `Análise financeira: ${anexo.name}` : ''),
        anexoNome: anexo?.name,
        acoesAplicadas,
        resultado: result,
      };

      if (acoesAplicadas.length === 0) {
        setOriginalSnapshot(snapshot);
      }
      setCurrentSnapshot(snapshot);
      setViewState('result');
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Ocorreu uma falha inesperada ao simular. Tente novamente.';
      setErrorMessage(message);
      if (acoesAplicadas.length > 0 && currentSnapshot) {
        setViewState('result');
      } else {
        setViewState('home');
      }
    }
  };

  // ## aqui eu fiz o envio inicial do formulário ou dos botões de exemplo rápido
  const handleHomeSubmit = (overrideText?: string) => {
    const text = (overrideText ?? scenarioInput).trim();
    if (!text && !attachment) return;
    runSimulation(text, [], overrideText ? null : attachment);
    if (overrideText && attachment) {
      setAttachment(null);
    }
  };

  // ## aqui eu fiz o empilhamento de contramedidas para recalcular o efeito dominó com a nova ação aplicada
  const handleApplyCountermeasure = (node: ConsequenceNode) => {
    if (!currentSnapshot) return;
    const nextAction: AppliedAction = {
      id: `${Date.now()}-${node.id}`,
      acao: node.acao_recomendada.trim(),
      noTitulo: node.titulo,
    };
    const nextStack = [...currentSnapshot.acoesAplicadas, nextAction];
    runSimulation(scenarioInput.trim() || currentSnapshot.cenarioOriginal, nextStack, attachment);
  };

  // ## aqui eu fiz a remoção de uma contramedida e o botão para restaurar o cenário original
  const handleRemoveAction = (actionId: string) => {
    if (!currentSnapshot) return;
    const remaining = currentSnapshot.acoesAplicadas.filter((a) => a.id !== actionId);
    if (remaining.length === 0 && originalSnapshot) {
      setErrorMessage(null);
      setSelectedNode(null);
      setCurrentSnapshot(originalSnapshot);
      return;
    }
    runSimulation(scenarioInput.trim() || currentSnapshot.cenarioOriginal, remaining, attachment);
  };

  const handleRestoreOriginal = () => {
    if (!originalSnapshot) return;
    setErrorMessage(null);
    setSelectedNode(null);
    setCurrentSnapshot(originalSnapshot);
  };

  const handleResetToHome = () => {
    setViewState('home');
    setSelectedNode(null);
    setCleanMode(false);
    setVagueMessage(null);
    setErrorMessage(null);
  };

  // # aqui eu fiz a inicialização do cenário salvo no monitoramento chamando a IA para criar o Plano de Ação
  const handleConfirmSaveMonitoring = async (titulo: string, prazoEstimado: TimeframeOption) => {
    if (!currentSnapshot) return;
    setIsSavingMonitoring(true);
    setSaveMonitoringError(null);

    try {
      const response = await fetch('/api/monitoring/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo,
          cenarioResumo: currentSnapshot.resultado.cenario_resumo,
          prazoEstimado,
          nos: currentSnapshot.resultado.nos,
          acoesAplicadas: currentSnapshot.acoesAplicadas,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Não foi possível salvar para acompanhamento.');
      }

      const initData = data as MonitoringInitResponse;
      const nowIso = new Date().toISOString();
      const newId = `mon-${Date.now()}`;

      const initialEntry: MonitoringUpdateEntry = {
        id: `upd-${Date.now()}`,
        ordem: 0,
        rotulo: 'Início',
        dataIso: nowIso,
        relatoUsuario: '',
        pontuacaoRisco: initData.pontuacaoInicial,
        status: initData.statusInicial,
        analiseIa: initData.analiseInicial,
      };

      const newScenario: MonitoredScenario = {
        id: newId,
        titulo,
        cenarioOriginal: currentSnapshot.cenarioOriginal,
        cenarioResumo: currentSnapshot.resultado.cenario_resumo,
        prazoEstimado,
        criadoEm: nowIso,
        atualizadoEm: nowIso,
        statusAtual: initData.statusInicial,
        pontuacaoAtual: initData.pontuacaoInicial,
        planoAcao: initData.planoAcao.map((step, idx) => ({
          id: `step-${Date.now()}-${idx}`,
          titulo: step.titulo,
          descricao: step.descricao,
          concluida: false,
        })),
        historico: [initialEntry],
        parecerFinal: null,
        areasImpactadas: currentSnapshot.resultado.areas,
      };

      setMonitoredScenarios((prev) => [newScenario, ...prev]);
      setActiveMonitoringId(newId);
      setIsSaveModalOpen(false);
      setSelectedNode(null);
      setCleanMode(false);
      setViewState('monitoring-detail');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Erro ao iniciar acompanhamento. Tente novamente.';
      setSaveMonitoringError(msg);
    } finally {
      setIsSavingMonitoring(false);
    }
  };

  // ## aqui eu fiz a marcação de etapas concluídas no Plano de Ação dentro do localStorage
  const handleToggleMonitoringStep = (scenarioId: string, stepId: string) => {
    setMonitoredScenarios((prev) =>
      prev.map((scenario) => {
        if (scenario.id !== scenarioId) return scenario;
        return {
          ...scenario,
          atualizadoEm: new Date().toISOString(),
          planoAcao: scenario.planoAcao.map((step) =>
            step.id === stepId ? { ...step, concluida: !step.concluida } : step
          ),
        };
      })
    );
  };

  // ## aqui eu fiz o envio de novas atualizações para reavaliar o risco e adicionar ponto no gráfico
  const handleSubmitMonitoringUpdate = async (
    scenarioId: string,
    updateText: string,
    customLabel?: string
  ) => {
    const target = monitoredScenarios.find((s) => s.id === scenarioId);
    if (!target) return;

    setIsUpdatingMonitoring(true);
    setUpdateMonitoringError(null);

    try {
      const response = await fetch('/api/monitoring/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: target.titulo,
          cenarioResumo: target.cenarioResumo,
          prazoEstimado: target.prazoEstimado,
          planoAcao: target.planoAcao,
          historico: target.historico,
          novaAtualizacao: updateText,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Não foi possível reavaliar o cenário.');
      }

      const updateData = data as MonitoringUpdateResponse;
      const nowIso = new Date().toISOString();
      const nextOrdem = target.historico.length;

      const newEntry: MonitoringUpdateEntry = {
        id: `upd-${Date.now()}`,
        ordem: nextOrdem,
        rotulo: customLabel || `Atualização ${nextOrdem}`,
        dataIso: nowIso,
        relatoUsuario: updateText,
        pontuacaoRisco: updateData.pontuacaoRisco,
        status: updateData.status,
        analiseIa: updateData.analiseIa,
      };

      setMonitoredScenarios((prev) =>
        prev.map((item) => {
          if (item.id !== scenarioId) return item;
          return {
            ...item,
            atualizadoEm: nowIso,
            statusAtual: updateData.status,
            pontuacaoAtual: updateData.pontuacaoRisco,
            historico: [...item.historico, newEntry],
            parecerFinal:
              updateData.status === 'zona_segura'
                ? updateData.parecerFinal || item.parecerFinal
                : null,
          };
        })
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Erro ao registrar atualização. Tente novamente.';
      setUpdateMonitoringError(msg);
    } finally {
      setIsUpdatingMonitoring(false);
    }
  };

  const handleDeleteMonitoredScenario = (scenarioId: string) => {
    setMonitoredScenarios((prev) => prev.filter((item) => item.id !== scenarioId));
    if (activeMonitoringId === scenarioId) {
      setActiveMonitoringId(null);
      setViewState('monitoring');
    }
  };

  if (viewState === 'home') {
    return (
      <HomeScreen
        scenario={scenarioInput}
        onScenarioChange={(val) => {
          setScenarioInput(val);
          if (vagueMessage) setVagueMessage(null);
          if (errorMessage) setErrorMessage(null);
        }}
        attachment={attachment}
        onAttachmentChange={(file) => {
          setAttachment(file);
          if (vagueMessage) setVagueMessage(null);
          if (errorMessage) setErrorMessage(null);
        }}
        onSubmit={handleHomeSubmit}
        vagueMessage={vagueMessage}
        errorMessage={errorMessage}
        monitoredCount={monitoredScenarios.length}
        onOpenMonitoring={() => {
          setUpdateMonitoringError(null);
          setViewState('monitoring');
        }}
      />
    );
  }

  if (viewState === 'loading') {
    return (
      <LoadingCascade
        scenarioText={loadingText}
        isCountermeasure={loadingActionCount > 0}
        actionCount={loadingActionCount}
      />
    );
  }

  const activeScenario = monitoredScenarios.find((s) => s.id === activeMonitoringId) || null;

  // # aqui eu fiz o layout compartilhado de resultados e acompanhamentos com barra superior limpa
  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* ## aqui eu fiz o cabeçalho com marca, navegação Simulador / Meus Acompanhamentos e ação principal */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#D9E2EC]">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {cleanMode ? (
            <span className="font-display text-lg font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0">
              CCQ <span className="text-[#EA580C]">AI</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResetToHome}
              className="font-display text-lg font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#C2410C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] rounded-md"
            >
              CCQ <span className="text-[#EA580C]">AI</span>
            </button>
          )}

          {cleanMode ? (
            <p className="hidden md:block text-sm text-[#334E68] truncate max-w-xl">
              Resumo Executivo
            </p>
          ) : (
            <nav
              aria-label="Navegação principal"
              className="flex items-center gap-6 text-sm"
            >
              <button
                type="button"
                onClick={() => {
                  if (currentSnapshot) {
                    setViewState('result');
                  } else {
                    handleResetToHome();
                  }
                }}
                className={`pb-0.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewState === 'result'
                    ? 'font-semibold text-[#0B1F3A] border-[#EA580C]'
                    : 'font-medium text-[#334E68] border-transparent hover:text-[#0B1F3A]'
                }`}
              >
                Simulação
              </button>
              <button
                type="button"
                onClick={() => {
                  setUpdateMonitoringError(null);
                  setViewState('monitoring');
                }}
                className={`pb-0.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewState === 'monitoring' || viewState === 'monitoring-detail'
                    ? 'font-semibold text-[#0B1F3A] border-[#EA580C]'
                    : 'font-medium text-[#334E68] border-transparent hover:text-[#0B1F3A]'
                }`}
              >
                Meus Acompanhamentos{monitoredScenarios.length > 0 ? ` (${monitoredScenarios.length})` : ''}
              </button>
            </nav>
          )}

          {cleanMode ? (
            <button
              type="button"
              onClick={() => setCleanMode(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D9E2EC] bg-white text-[#0B1F3A] text-xs sm:text-sm font-semibold hover:border-[#EA580C] hover:text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2"
            >
              <EyeOff className="w-4 h-4" aria-hidden="true" />
              <span>Sair da Visualização Limpa</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetToHome}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C2410C] text-white text-xs sm:text-sm font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Nova Simulação</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1">
        {errorMessage && !cleanMode && viewState === 'result' && (
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <div
              role="alert"
              className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-950 text-sm"
            >
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{errorMessage}</p>
            </div>
          </div>
        )}

        {viewState === 'result' && currentSnapshot && (
          <CascadeBoard
            snapshot={currentSnapshot}
            originalSnapshot={originalSnapshot}
            cleanMode={cleanMode}
            onToggleCleanMode={() => setCleanMode((prev) => !prev)}
            onSaveForMonitoring={() => {
              setSaveMonitoringError(null);
              setIsSaveModalOpen(true);
            }}
            onRemoveAction={handleRemoveAction}
            onRestoreOriginal={handleRestoreOriginal}
            selectedNode={selectedNode}
            onSelectNode={setSelectedNode}
          />
        )}

        {viewState === 'monitoring' && (
          <MonitoringListView
            scenarios={monitoredScenarios}
            onOpenScenario={(id) => {
              setActiveMonitoringId(id);
              setUpdateMonitoringError(null);
              setViewState('monitoring-detail');
            }}
            onDeleteScenario={handleDeleteMonitoredScenario}
            onGoToSimulator={handleResetToHome}
          />
        )}

        {viewState === 'monitoring-detail' && activeScenario && (
          <MonitoredScenarioDetail
            scenario={activeScenario}
            isUpdating={isUpdatingMonitoring}
            updateError={updateMonitoringError}
            onBack={() => {
              setUpdateMonitoringError(null);
              setViewState('monitoring');
            }}
            onToggleStep={handleToggleMonitoringStep}
            onSubmitUpdate={handleSubmitMonitoringUpdate}
            onDelete={handleDeleteMonitoredScenario}
          />
        )}
      </main>

      <NodeDetailDrawer
        node={selectedNode}
        acoesAplicadas={currentSnapshot?.acoesAplicadas || []}
        onClose={() => setSelectedNode(null)}
        onApplyCountermeasure={handleApplyCountermeasure}
        isSimulating={false}
      />

      <SaveMonitoringModal
        isOpen={isSaveModalOpen}
        defaultTitle={currentSnapshot?.cenarioOriginal || ''}
        isSubmitting={isSavingMonitoring}
        errorMessage={saveMonitoringError}
        onClose={() => setIsSaveModalOpen(false)}
        onConfirm={handleConfirmSaveMonitoring}
      />
    </div>
  );
}
