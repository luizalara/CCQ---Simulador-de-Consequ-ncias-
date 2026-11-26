// # aqui eu fiz os tipos base de impacto e severidade para os nós da cascata
export type ImpactType = 'negativo' | 'positivo' | 'neutro';
export type SeverityLevel = 'alta' | 'media' | 'baixa';

// ## aqui eu fiz a estrutura de cada nó de consequência nos 3 graus
export interface ConsequenceNode {
  id: string;
  grau: 1 | 2 | 3;
  area: string;
  titulo: string;
  impacto: ImpactType;
  severidade: SeverityLevel;
  explicacao: string;
  acao_recomendada: string;
}

// ## aqui eu fiz o tipo das conexões causais entre origem e destino
export interface ConsequenceConnection {
  origem: string;
  destino: string;
}

// ## aqui eu fiz o tipo dos indicadores reais extraídos do documento anexado
export interface ExtractedDocumentMetric {
  rotulo: string;
  valor: string;
}

// # aqui eu fiz o formato completo do resultado que volta da API de simulação
export interface SimulationResult {
  erro: string | null;
  cenario_resumo: string;
  dados_documento: ExtractedDocumentMetric[];
  areas: string[];
  nos: ConsequenceNode[];
  conexoes: ConsequenceConnection[];
}

// ## aqui eu fiz a lista de tipos MIME permitidos para o upload de documentos
export type AllowedAttachmentMime =
  | 'image/jpeg'
  | 'image/png'
  | 'application/pdf'
  | 'text/csv'
  | 'text/plain';

// ## aqui eu fiz a interface do anexo enviado em base64 para o backend
export interface DocumentAttachment {
  name: string;
  mimeType: AllowedAttachmentMime;
  size: number;
  data: string; // base64 without data: prefix
}

// ## aqui eu fiz o formato de cada contramedida acumulada pelo usuário
export interface AppliedAction {
  id: string;
  acao: string;
  noTitulo: string;
}

// ## aqui eu fiz o payload da requisição e o snapshot salvo da simulação
export interface SimulationRequest {
  cenario: string;
  acoesAplicadas?: AppliedAction[];
  anexo?: DocumentAttachment | null;
}

export interface SimulationSnapshot {
  cenarioOriginal: string;
  anexoNome?: string;
  acoesAplicadas: AppliedAction[];
  resultado: SimulationResult;
}
