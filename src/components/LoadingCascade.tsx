import { Loader2 } from 'lucide-react';

interface LoadingCascadeProps {
  scenarioText: string;
  isCountermeasure?: boolean;
  actionCount?: number;
}

// # aqui eu fiz a tela limpa de carregamento enquanto a IA calcula os 3 graus de consequências
export function LoadingCascade({
  scenarioText,
  isCountermeasure,
  actionCount = 0,
}: LoadingCascadeProps) {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-12">
      {/* ## aqui eu fiz o card central com spinner laranja e o texto do cenário sendo simulado */}
      <div className="w-full max-w-md bg-white border border-[#D9E2EC] rounded-2xl p-8 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-orange-50 text-[#EA580C] border border-orange-200 mb-5">
          <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
        </div>

        <h2 className="font-display text-xl font-semibold text-[#0B1F3A] mb-2">
          {isCountermeasure
            ? `Recalculando com ${actionCount} ${
                actionCount === 1 ? 'contramedida aplicada' : 'contramedidas aplicadas'
              }`
            : 'Simulando efeito dominó'}
        </h2>

        <p className="text-sm text-[#334E68] line-clamp-3 leading-relaxed">
          “{scenarioText}”
        </p>
      </div>
    </div>
  );
}
