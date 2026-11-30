import React, { useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  HelpCircle,
  AlertCircle,
  Paperclip,
  X,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import type { AllowedAttachmentMime, DocumentAttachment } from '../types/simulation';

interface HomeScreenProps {
  scenario: string;
  onScenarioChange: (value: string) => void;
  attachment: DocumentAttachment | null;
  onAttachmentChange: (file: DocumentAttachment | null) => void;
  onSubmit: (text?: string) => void;
  vagueMessage: string | null;
  errorMessage: string | null;
  monitoredCount: number;
  onOpenMonitoring: () => void;
}

// # aqui eu fiz os exemplos prontos para testar rápido e o limite de 5 MB por arquivo
const QUICK_EXAMPLES = [
  'Perda do principal fornecedor',
  'Aumento de 20% nos preços',
  'Contratação de um novo gerente',
];

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

// ## aqui eu fiz a validação de tipo MIME para aceitar apenas JPG, PNG, PDF, CSV e TXT
function resolveMimeType(file: File): AllowedAttachmentMime | null {
  const type = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (type === 'image/jpeg' || type === 'image/jpg' || ext === 'jpg' || ext === 'jpeg') {
    return 'image/jpeg';
  }
  if (type === 'image/png' || ext === 'png') {
    return 'image/png';
  }
  if (type === 'application/pdf' || ext === 'pdf') {
    return 'application/pdf';
  }
  if (type === 'text/csv' || ext === 'csv') {
    return 'text/csv';
  }
  if (type === 'text/plain' || ext === 'txt') {
    return 'text/plain';
  }
  return null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function HomeScreen({
  scenario,
  onScenarioChange,
  attachment,
  onAttachmentChange,
  onSubmit,
  vagueMessage,
  errorMessage,
  monitoredCount,
  onOpenMonitoring,
}: HomeScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  // # aqui eu fiz o estado das boas-vindas salvo no localStorage para quem entra pela primeira vez
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ccq_welcome_dismissed') !== 'true';
    } catch {
      return true;
    }
  });

  const dismissWelcome = () => {
    setShowWelcome(false);
    try {
      window.localStorage.setItem('ccq_welcome_dismissed', 'true');
    } catch {
      // Ignore storage access restrictions
    }
  };

  // ## aqui eu fiz a leitura do arquivo anexado convertendo para base64 antes de enviar para a API
  const processFile = (file: File) => {
    setFileError(null);
    const mimeType = resolveMimeType(file);
    if (!mimeType) {
      setFileError(
        'Formato não suportado. Anexe uma imagem (JPG, PNG), PDF, planilha CSV ou arquivo de texto.'
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError('O arquivo excede o limite de 5 MB. Envie um arquivo menor.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      const base64Data = commaIndex >= 0 ? result.slice(commaIndex + 1) : '';
      if (!base64Data) {
        setFileError('Não foi possível ler o arquivo selecionado.');
        return;
      }
      onAttachmentChange({
        name: file.name,
        mimeType,
        size: file.size,
        data: base64Data,
      });
    };
    reader.onerror = () => {
      setFileError('Falha ao carregar o arquivo. Tente novamente.');
    };
    reader.readAsDataURL(file);
  };

  // ## aqui eu fiz os eventos de seleção pelo botão de clipe e de arrastar e soltar (drag-and-drop)
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onSubmit();
    }
  };

  const handleExampleClick = (example: string) => {
    onScenarioChange(example);
    onSubmit(example);
  };

  const canSubmit = Boolean(scenario.trim() || attachment);

  return (
    <main className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-2xl">
        {/* ## aqui eu fiz a navegação discreta no topo para acessar Meus Acompanhamentos direto da tela inicial */}
        <div className="flex items-center justify-center gap-6 mb-6 text-sm">
          <span className="font-semibold text-[#0B1F3A] border-b-2 border-[#EA580C] pb-1 whitespace-nowrap">
            Simulador
          </span>
          <button
            type="button"
            onClick={onOpenMonitoring}
            className="inline-flex items-center gap-1.5 font-medium text-[#334E68] hover:text-[#C2410C] pb-1 border-b-2 border-transparent transition-colors cursor-pointer whitespace-nowrap"
          >
            <Activity className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            <span>Meus Acompanhamentos</span>
            {monitoredCount > 0 && (
              <span className="font-mono text-xs text-[#C2410C] font-semibold tabular-nums">
                ({monitoredCount})
              </span>
            )}
          </button>
        </div>

        <div className="text-center mb-8">
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] mb-3"
            style={{ textWrap: 'balance' }}
          >
            CCQ <span className="text-[#EA580C]">AI</span> — Simulador de Consequências
          </h1>
          <p className="text-base text-[#334E68] max-w-xl mx-auto leading-relaxed">
            Descreva uma decisão ou problema — e anexe notas fiscais, PDFs ou planilhas para simular com seus números reais.
          </p>
        </div>

        {/* # aqui eu fiz a mensagem discreta de boas-vindas para usuários estreantes explicando o Ripple AI */}
        {showWelcome && (
          <section
            aria-label="Boas-vindas e guia rápido"
            className="mb-5 rounded-2xl bg-[#F8FAFC] border border-[#D9E2EC] px-4 py-3.5 sm:px-5 sm:py-4 text-left"
          >
            <div className="flex items-start justify-between gap-3 mb-2">
              <p className="text-sm font-semibold text-[#0B1F3A]">
                Bem-vindo ao <span className="text-[#EA580C]">Ripple AI</span> — simule o efeito dominó antes de decidir
              </p>
              <button
                type="button"
                onClick={dismissWelcome}
                aria-label="Fechar mensagem de boas-vindas"
                className="p-1 -mr-1 -mt-0.5 rounded-lg text-[#486581] hover:text-[#0B1F3A] hover:bg-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[#334E68] leading-relaxed mb-2.5">
              <div>
                <span className="font-semibold text-[#0B1F3A] block">Cascata em 3 graus</span>
                Mapeia impactos imediatos, diretos e sistêmicos por área.
              </div>
              <div>
                <span className="font-semibold text-[#0B1F3A] block">Notas e PDFs reais</span>
                Extrai custos, receitas e prazos de relatórios ou recibos.
              </div>
              <div>
                <span className="font-semibold text-[#0B1F3A] block">Contramedidas</span>
                Permite aplicar ações práticas e recalcular o desfecho.
              </div>
            </div>

            <p className="text-xs text-[#486581] pt-2 border-t border-[#E6EDF5]">
              <span className="font-semibold text-[#C2410C]">Por onde começar:</span> descreva uma decisão no campo abaixo, clique em um exemplo pronto ou anexe um relatório ou nota fiscal.
            </p>
          </section>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative bg-white rounded-2xl p-3 sm:p-4 shadow-xs transition-all border ${
              isDragging
                ? 'border-[#EA580C] ring-2 ring-[#EA580C]/20 bg-orange-50/30'
                : 'border-[#D9E2EC] focus-within:border-[#EA580C] focus-within:ring-2 focus-within:ring-[#EA580C]/15'
            }`}
          >
            <label htmlFor="scenario-input" className="sr-only">
              Descreva o cenário, decisão ou dúvida
            </label>
            <textarea
              id="scenario-input"
              rows={4}
              value={scenario}
              onChange={(e) => onScenarioChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ex.: Vale a pena dar 15% de desconto com base nesta nota fiscal? Ou: Uma loja perde seu principal fornecedor..."
              className="w-full resize-none bg-transparent text-[#0B1F3A] placeholder:text-[#627D98] text-base leading-relaxed focus:outline-none p-1"
              maxLength={1500}
            />

            {/* ## aqui eu fiz a prévia do documento anexado com opção de remover */}
            {attachment && (
              <div className="mt-2 mb-1 flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#D9E2EC]">
                <div className="flex items-center gap-3 min-w-0">
                  {attachment.mimeType.startsWith('image/') ? (
                    <img
                      src={`data:${attachment.mimeType};base64,${attachment.data}`}
                      alt={`Prévia de ${attachment.name}`}
                      className="w-9 h-9 rounded-lg object-cover border border-[#D9E2EC] shrink-0"
                    />
                  ) : attachment.mimeType === 'text/csv' ? (
                    <div className="w-9 h-9 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center text-[#C2410C] shrink-0">
                      <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center text-[#C2410C] shrink-0">
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1F3A] truncate">
                      {attachment.name}
                    </p>
                    <p className="text-[11px] text-[#486581] font-mono tabular-nums">
                      {formatFileSize(attachment.size)} · Pronto para leitura financeira
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAttachmentChange(null);
                    setFileError(null);
                  }}
                  aria-label="Remover documento anexado"
                  className="p-1.5 rounded-lg text-[#486581] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Drag overlay hint */}
            {isDragging && (
              <div className="mt-2 px-3 py-2 rounded-xl border border-dashed border-[#EA580C] bg-orange-50/70 flex items-center justify-center gap-2 text-xs font-semibold text-[#C2410C]">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Solte o documento aqui (JPG, PNG, PDF, CSV ou TXT)</span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,.csv,.txt,image/jpeg,image/png,application/pdf,text/csv,text/plain"
              onChange={handleFileInputChange}
              className="hidden"
            />

            {/* ## aqui eu fiz o rodapé do campo com o botão de clipe para anexar arquivo e o botão principal */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 mt-2 border-t border-[#E6EDF5]">
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D9E2EC] bg-[#F8FAFC] text-xs font-semibold text-[#102A43] hover:border-[#EA580C] hover:bg-orange-50/60 hover:text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                >
                  <Paperclip className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                  <span>{attachment ? 'Trocar documento' : 'Anexar documento'}</span>
                </button>
                <span className="text-xs text-[#486581] inline-flex items-center gap-1 tabular-nums">
                  <ImageIcon className="w-3.5 h-3.5 text-[#829AB1] hidden sm:inline" aria-hidden="true" />
                  <span>PDF, JPG, PNG ou CSV · {scenario.length}/1500</span>
                </span>
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] text-white text-sm font-semibold hover:bg-[#9A3412] disabled:bg-[#E6EDF5] disabled:text-[#829AB1] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2"
              >
                <span>Simular Efeito Dominó</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {fileError && (
            <div
              role="alert"
              className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-950 text-sm leading-relaxed"
            >
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-red-900">{fileError}</p>
            </div>
          )}

          {vagueMessage && (
            <div
              role="status"
              className="flex items-start gap-3 p-4 rounded-xl bg-orange-50 border border-orange-200 text-[#0B1F3A] text-sm leading-relaxed"
            >
              <HelpCircle className="w-5 h-5 text-[#C2410C] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#9A3412] mb-0.5">
                  Precisamos de informações adicionais
                </p>
                <p className="text-[#243B53]">{vagueMessage}</p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-950 text-sm leading-relaxed"
            >
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-red-950 mb-0.5">Não foi possível simular</p>
                <p className="text-red-900">{errorMessage}</p>
              </div>
            </div>
          )}
        </form>

        {/* # aqui eu fiz os botões de exemplos rápidos para testar a simulação com um clique */}
        <div className="mt-8">
          <p className="text-xs font-medium text-[#486581] text-center mb-3">
            Ou experimente um cenário rápido
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {QUICK_EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => handleExampleClick(example)}
                className="px-4 py-2 rounded-xl bg-white border border-[#D9E2EC] text-sm font-medium text-[#102A43] hover:border-[#EA580C] hover:bg-orange-50/60 hover:text-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
