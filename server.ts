// # aqui eu fiz os imports do servidor Express, Vite e SDK oficial do Gemini
import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AllowedAttachmentMime,
  AppliedAction,
  ConsequenceConnection,
  ConsequenceNode,
  DocumentAttachment,
  ExtractedDocumentMetric,
  ImpactType,
  MonitoringInitResponse,
  MonitoringUpdateResponse,
  RiskStatus,
  SeverityLevel,
  SimulationResult,
} from './src/types/simulation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ## aqui eu fiz o limite de 5 MB para anexos e os formatos de arquivo aceitos
const PORT = Number(process.env.PORT) || 3000;
const MAX_ATTACHMENT_BASE64_LENGTH = 7_000_000; // ~5 MB binary

const ALLOWED_MIME_TYPES = new Set<AllowedAttachmentMime>([
  'image/jpeg',
  'image/png',
  'application/pdf',
  'text/csv',
  'text/plain',
]);

// ## aqui eu fiz a instância do cliente Gemini usando a chave segura do servidor
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// # aqui eu fiz as instruções do sistema para a IA gerar os 3 graus e seguir os números reais do documento
const SYSTEM_INSTRUCTION = `Você é o motor analítico do "CCQ AI — Simulador de Consequências".
Sua função é analisar decisões de negócios, eventos operacionais, problemas ou dúvidas financeiras descritos pelo usuário — incluindo documentos financeiros anexados (notas fiscais, recibos, PDFs, relatórios de lucro/perda ou planilhas CSV) — e mapear o efeito dominó em cadeia ao longo de 3 graus de profundidade.

REGRAS ESTRITAS:
1. Idioma: Responda sempre em Português do Brasil claro, direto e de fácil leitura.
2. Tratamento de entradas vagas, ilegíveis ou incompletas:
   - Sem anexo: só preencha "erro" quando o texto NÃO contiver nenhum evento, decisão, mudança ou problema identificável (ex.: "oi", "teste", "asdf", palavras isoladas como "coisa"). Nunca rejeite cenários curtos válidos (ex.: "Aumento de 20% nos preços").
   - Com anexo financeiro: se a imagem ou documento estiver cortado, borrado, ilegível, não contiver dados financeiros legíveis, OU faltar qualquer valor indispensável para calcular o que o usuário pediu (custo, margem, ponto de equilíbrio, lucro ou impacto no caixa — por exemplo, falta preço de venda para calcular margem/lucro ou faltam custos fixos para ponto de equilíbrio exato), PROÍBA-SE DE INVENTAR NÚMEROS. Preencha "erro" explicando exatamente quais dados estão faltando ou ilegíveis para concluir a simulação, deixe "cenario_resumo" como "" e retorne todos os arrays vazios [].
3. Análise estritamente baseada nos dados reais (quando houver documento anexado):
   - Extraia primeiro os números-chave literais do documento para "dados_documento" (3 a 6 itens como custos unitários, impostos, quantidades, prazos de pagamento, receita, lucro/prejuízo).
   - PROIBIDO INVENTAR ESTIMATIVAS: Sempre que houver um arquivo enviado, TODOS os cálculos de custo, margem, ponto de equilíbrio, lucro e impacto no caixa devem seguir estritamente os valores reais do documento (e eventuais números informados explicitamente pelo usuário). Nunca suponha preços, alíquotas, volumes ou valores monetários que não existam no documento.
   - Aplique esses valores reais e suas contas exatas nas explicações e ações recomendadas em toda a simulação (1º, 2º e 3º grau).
   - Se NÃO houver documento anexado, retorne "dados_documento" como array vazio [].
4. Premissa explícita apenas quando NÃO houver documento:
   - Somente quando não houver documento anexado nem setor especificado, adote a premissa mais natural e declare-a de forma curta em "cenario_resumo". Com arquivo anexado, nunca invente premissas numéricas.
5. Estrutura da cadeia quando a entrada for válida:
   - Defina "erro" como null.
   - "areas": Liste no máximo 4 áreas principais impactadas (entre 2 e 4 áreas, nomes curtos de 1 a 2 palavras, ex.: "Estoque", "Vendas", "Caixa", "Margem").
   - "nos": Crie entre 6 e 8 nós distribuídos pelos 3 graus:
     * Grau 1 (Impacto Imediato): 2 nós que ocorrem logo após a decisão/evento.
     * Grau 2 (Consequência Direta): 2 a 3 nós desencadeados pelos nós de Grau 1.
     * Grau 3 (Efeito Sistêmico): 2 a 3 nós de médio/longo prazo desencadeados pelos nós de Grau 2.
   - Regras de cada nó:
     * "id": identificador sequencial ("n1", "n2", ...).
     * "grau": inteiro 1, 2 ou 3.
     * "area": DEVE ser exatamente igual a um dos valores do array "areas".
     * "titulo": frase completa e natural com 3 a 6 PALAVRAS (nunca passe de 6 palavras).
     * "impacto": "negativo", "positivo" ou "neutro".
     * "severidade": "alta", "media" ou "baixa".
     * "explicacao": 1 a 2 frases diretas explicando a relação de causa e efeito (com números/estimativas quando houver documento).
     * "acao_recomendada": 1 frase prática para mitigar o risco (se negativo/neutro) ou potencializar o ganho (se positivo).
   - "conexoes": Lista rigorosa das conexões causais:
     * Todo nó de grau 1 deve ter origem "origem".
     * Todo nó de grau 2 deve ter pelo menos 1 origem que seja um "id" real de nó de grau 1.
     * Todo nó de grau 3 deve ter pelo menos 1 origem que seja um "id" real de nó de grau 2.
     * Nenhum nó pode ficar desconectado.
6. Simulação com pilha de contramedidas aplicadas:
   - Quando uma ou mais contramedidas forem informadas, simule o NOVO desfecho considerando o cenário original (e os dados reais do documento anexado, se houver) somado a TODAS as contramedidas listadas em conjunto.`;

// ## aqui eu fiz o schema JSON estruturado para garantir que o Gemini responda sempre no formato certo
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    erro: {
      type: Type.STRING,
      nullable: true,
      description:
        'Mensagem amigável pedindo mais contexto ou indicando exatamente quais dados faltam/estão ilegíveis no documento; caso contrário, null.',
    },
    cenario_resumo: {
      type: Type.STRING,
      description: 'Resumo curto e objetivo do cenário simulado.',
    },
    dados_documento: {
      type: Type.ARRAY,
      description:
        'Lista de 3 a 6 números-chave extraídos do documento financeiro anexado (vazio se não houver documento ou se houver erro).',
      items: {
        type: Type.OBJECT,
        properties: {
          rotulo: {
            type: Type.STRING,
            description: 'Nome do dado financeiro extraído (ex.: Custo Unitário, Impostos, Prazo de Pagamento).',
          },
          valor: {
            type: Type.STRING,
            description: 'Valor exato identificado no documento (ex.: R$ 42,50, 18%, 30 dias).',
          },
        },
        required: ['rotulo', 'valor'],
      },
    },
    areas: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Lista de no máximo 4 áreas principais impactadas.',
    },
    nos: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          grau: { type: Type.INTEGER },
          area: { type: Type.STRING },
          titulo: {
            type: Type.STRING,
            description: 'Frase completa e curta, estritamente com no máximo 6 palavras.',
          },
          impacto: {
            type: Type.STRING,
            enum: ['negativo', 'positivo', 'neutro'],
          },
          severidade: {
            type: Type.STRING,
            enum: ['alta', 'media', 'baixa'],
          },
          explicacao: {
            type: Type.STRING,
            description: '1 a 2 frases diretas explicando a causa e o efeito.',
          },
          acao_recomendada: {
            type: Type.STRING,
            description: '1 frase prática recomendando uma ação concreta.',
          },
        },
        required: [
          'id',
          'grau',
          'area',
          'titulo',
          'impacto',
          'severidade',
          'explicacao',
          'acao_recomendada',
        ],
      },
    },
    conexoes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          origem: { type: Type.STRING },
          destino: { type: Type.STRING },
        },
        required: ['origem', 'destino'],
      },
    },
  },
  required: ['erro', 'cenario_resumo', 'dados_documento', 'areas', 'nos', 'conexoes'],
};

const TRIVIAL_VAGUE_INPUTS = new Set([
  'oi',
  'ola',
  'olá',
  'hello',
  'hi',
  'teste',
  'test',
  'nada',
  'coisa',
  'algo',
  'problema',
  'mudanca',
  'mudança',
  'decisao',
  'decisão',
  'sim',
  'nao',
  'não',
  'ok',
]);

// # aqui eu fiz o filtro rápido para barrar entradas vagas antes mesmo de chamar a IA
function isObviouslyVague(text: string): string | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized || normalized.length < 4 || !/[a-zà-ú]/i.test(normalized)) {
    return 'Descreva um evento, decisão ou problema com um pouco mais de detalhes (por exemplo: "Perda do principal fornecedor" ou "Aumento de 20% nos preços").';
  }
  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length === 1 && (TRIVIAL_VAGUE_INPUTS.has(normalized) || normalized.length < 5)) {
    return 'Preciso de um pouco mais de contexto para mapear o efeito dominó. Experimente informar uma situação ou decisão específica, como "Atraso recorrente nas entregas" ou "Abertura de nova filial".';
  }
  if (TRIVIAL_VAGUE_INPUTS.has(normalized)) {
    return 'Essa descrição está genérica demais. Conte qual decisão ou evento aconteceu para que eu possa simular os impactos em cadeia.';
  }
  return null;
}

interface ValidationOutcome {
  result: SimulationResult;
  issues: string[];
}

// # aqui eu fiz a validação e normalização dos nós, áreas e conexões causais retornados pela IA
function validateAndNormalize(raw: SimulationResult, hasAttachment: boolean): ValidationOutcome {
  const erroText =
    typeof raw.erro === 'string' && raw.erro.trim() !== '' && raw.erro.trim().toLowerCase() !== 'null'
      ? raw.erro.trim()
      : null;

  if (erroText) {
    return {
      result: {
        erro: erroText,
        cenario_resumo: '',
        dados_documento: [],
        areas: [],
        nos: [],
        conexoes: [],
      },
      issues: [],
    };
  }

  const dadosDocumento: ExtractedDocumentMetric[] =
    hasAttachment && Array.isArray(raw.dados_documento)
      ? raw.dados_documento
          .map((item) => ({
            rotulo: String(item?.rotulo || '').trim(),
            valor: String(item?.valor || '').trim(),
          }))
          .filter((item) => item.rotulo && item.valor)
          .slice(0, 6)
      : [];

  const areas = Array.isArray(raw.areas)
    ? Array.from(new Set(raw.areas.map((a) => String(a).trim()).filter(Boolean))).slice(0, 4)
    : [];

  const issues: string[] = [];

  const validNos: ConsequenceNode[] = (Array.isArray(raw.nos) ? raw.nos : [])
    .map((node, index) => {
      const grauNum = Number(node.grau);
      const grau: 1 | 2 | 3 = grauNum === 1 ? 1 : grauNum === 2 ? 2 : 3;
      const area = areas.includes(node.area) ? node.area : areas[0] || String(node.area || 'Geral');
      if (!areas.includes(area) && areas.length < 4) {
        areas.push(area);
      }

      const cleanTitle = String(node.titulo || '').trim().replace(/\s+/g, ' ');

      const impacto: ImpactType =
        node.impacto === 'positivo' || node.impacto === 'neutro' ? node.impacto : 'negativo';
      const severidade: SeverityLevel =
        node.severidade === 'alta' || node.severidade === 'baixa' ? node.severidade : 'media';

      return {
        id: String(node.id || `n${index + 1}`),
        grau,
        area,
        titulo: cleanTitle || 'Consequência identificada',
        impacto,
        severidade,
        explicacao: String(node.explicacao || '').trim(),
        acao_recomendada: String(node.acao_recomendada || '').trim(),
      };
    })
    .filter((n) => n.titulo && n.explicacao);

  const nodeById = new Map(validNos.map((n) => [n.id, n]));
  const rawConnections: ConsequenceConnection[] = Array.isArray(raw.conexoes) ? raw.conexoes : [];

  const validConnections: ConsequenceConnection[] = [];
  const seenEdges = new Set<string>();

  for (const conn of rawConnections) {
    const target = nodeById.get(conn.destino);
    if (!target) continue;

    if (target.grau === 1 && conn.origem === 'origem') {
      const key = `origem->${target.id}`;
      if (!seenEdges.has(key)) {
        seenEdges.add(key);
        validConnections.push({ origem: 'origem', destino: target.id });
      }
      continue;
    }

    const source = nodeById.get(conn.origem);
    if (source && source.grau === target.grau - 1) {
      const key = `${source.id}->${target.id}`;
      if (!seenEdges.has(key)) {
        seenEdges.add(key);
        validConnections.push({ origem: source.id, destino: target.id });
      }
    }
  }

  const connectedTargets = new Set(validConnections.map((c) => c.destino));
  for (const node of validNos) {
    if (!connectedTargets.has(node.id)) {
      if (node.grau === 1) {
        validConnections.push({ origem: 'origem', destino: node.id });
      } else {
        issues.push(
          `O nó "${node.id}" (grau ${node.grau}) está desconectado de qualquer nó de grau ${node.grau - 1}.`
        );
      }
    }
  }

  return {
    result: {
      erro: null,
      cenario_resumo: String(raw.cenario_resumo || '').trim(),
      dados_documento: dadosDocumento,
      areas,
      nos: validNos,
      conexoes: validConnections,
    },
    issues,
  };
}

// # aqui eu fiz a configuração do modelo principal e do modelo de contingência para evitar quedas por erro 503
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorText(err: unknown): string {
  if (err instanceof Error) return err.message || '';
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return '';
  }
}

function getErrorStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object' && 'status' in err) {
    const status = (err as { status?: unknown }).status;
    if (typeof status === 'number') return status;
  }
  const text = getErrorText(err);
  const match = text.match(/"code"\s*:\s*(\d{3})/);
  return match ? Number(match[1]) : undefined;
}

// ## aqui eu fiz a detecção de erros temporários (503, 429, rede) e a tradução para mensagens amigáveis em português
function isTransientError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 503 || status === 502 || status === 504 || status === 500 || status === 429) {
    return true;
  }
  const text = getErrorText(err).toLowerCase();
  return (
    text.includes('unavailable') ||
    text.includes('high demand') ||
    text.includes('overloaded') ||
    text.includes('econnreset') ||
    text.includes('etimedout') ||
    text.includes('fetch failed')
  );
}

function formatFriendlyApiError(err: unknown): { status: number; message: string } {
  const status = getErrorStatus(err);
  const text = getErrorText(err).toLowerCase();

  if (status === 503 || text.includes('unavailable') || text.includes('high demand')) {
    return {
      status: 503,
      message:
        'O serviço de inteligência artificial está com alta demanda no momento. Aguarde alguns segundos e tente novamente.',
    };
  }

  if (status === 429 || text.includes('resource_exhausted')) {
    return {
      status: 429,
      message:
        'Limite temporário de solicitações atingido. Aguarde alguns instantes e tente novamente.',
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    text.includes('permission_denied') ||
    text.includes('api_key_invalid')
  ) {
    return {
      status: 500,
      message:
        'Não foi possível autenticar com o serviço de IA. Verifique a chave configurada em Settings > Secrets.',
    };
  }

  return {
    status: 500,
    message: 'Não foi possível concluir a simulação no momento. Tente novamente em instantes.',
  };
}

type ContentPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

// # aqui eu fiz a montagem multimodal do prompt juntando imagem/PDF em inlineData ou texto/CSV decodificado
function buildGeminiContents(prompt: string, attachment: DocumentAttachment | null): { parts: ContentPart[] } {
  const parts: ContentPart[] = [];

  if (attachment) {
    if (attachment.mimeType === 'text/csv' || attachment.mimeType === 'text/plain') {
      const decodedText = Buffer.from(attachment.data, 'base64').toString('utf8').slice(0, 60_000);
      parts.push({
        text: `--- DOCUMENTO ANEXADO (${attachment.name}) ---\n${decodedText}\n--- FIM DO DOCUMENTO ---`,
      });
    } else {
      parts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      });
    }
  }

  parts.push({ text: prompt });
  return { parts };
}

// ## aqui eu fiz as tentativas com backoff exponencial e ThinkingLevel.LOW para responder mais rápido
async function callModelWithRetry(
  contents: { parts: ContentPart[] },
  model: string,
  maxAttempts = 3,
  systemInstruction: string = SYSTEM_INSTRUCTION,
  responseSchema: object = RESPONSE_SCHEMA
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || attempt === maxAttempts) {
        throw err;
      }
      const baseDelay = attempt === 1 ? 900 : 2000;
      const jitter = Math.floor(Math.random() * 350);
      await sleep(baseDelay + jitter);
    }
  }
  throw lastError;
}

// ## aqui eu fiz a troca automática para o modelo de contingência caso o principal esteja sobrecarregado
async function callGeminiResilient(
  contents: { parts: ContentPart[] },
  systemInstruction: string = SYSTEM_INSTRUCTION,
  responseSchema: object = RESPONSE_SCHEMA
) {
  try {
    return await callModelWithRetry(contents, PRIMARY_MODEL, 3, systemInstruction, responseSchema);
  } catch (err) {
    if (isTransientError(err)) {
      console.warn(
        `Modelo ${PRIMARY_MODEL} indisponível temporariamente; tentando contingência com ${FALLBACK_MODEL}.`
      );
      return await callModelWithRetry(contents, FALLBACK_MODEL, 2, systemInstruction, responseSchema);
    }
    throw err;
  }
}

// # aqui eu fiz a função principal da simulação que valida o grafo e pede reparo se algum nó ficar desconectado
async function generateSimulation(
  prompt: string,
  attachment: DocumentAttachment | null
): Promise<SimulationResult> {
  const contents = buildGeminiContents(prompt, attachment);
  const firstResponse = await callGeminiResilient(contents);

  const rawText = (firstResponse.text ?? '').trim();
  if (!rawText) {
    throw new Error('O modelo retornou uma resposta vazia.');
  }

  const firstParsed = JSON.parse(rawText) as SimulationResult;
  const firstCheck = validateAndNormalize(firstParsed, Boolean(attachment));

  if (firstCheck.result.erro || firstCheck.issues.length === 0) {
    return firstCheck.result;
  }

  const repairPrompt = `${prompt}

CORREÇÃO OBRIGATÓRIA NA RESPOSTA ANTERIOR:
- ${firstCheck.issues.join('\n- ')}
Garanta que todo nó de grau 2 tenha conexão explícita partindo de um nó de grau 1, e todo nó de grau 3 tenha conexão explícita partindo de um nó de grau 2.`;

  const retryResponse = await callGeminiResilient(buildGeminiContents(repairPrompt, attachment));

  const retryText = (retryResponse.text ?? '').trim();
  if (!retryText) {
    return firstCheck.result;
  }

  const retryParsed = JSON.parse(retryText) as SimulationResult;
  return validateAndNormalize(retryParsed, Boolean(attachment)).result;
}

// # aqui eu fiz a validação de segurança do anexo (MIME type, base64 válido e limite de tamanho)
function validateAttachment(raw: unknown): { attachment: DocumentAttachment | null; error?: string } {
  if (raw === null || raw === undefined) {
    return { attachment: null };
  }

  if (typeof raw !== 'object') {
    return { attachment: null, error: 'Formato de anexo inválido.' };
  }

  const obj = raw as Partial<DocumentAttachment>;
  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim() : '';

  if (!ALLOWED_MIME_TYPES.has(mimeType as AllowedAttachmentMime)) {
    return {
      attachment: null,
      error: 'Tipo de arquivo não suportado. Envie imagens (JPG, PNG), PDF, CSV ou texto.',
    };
  }

  const data = typeof obj.data === 'string' ? obj.data.trim() : '';
  if (!data || !/^[A-Za-z0-9+/=]+$/.test(data)) {
    return { attachment: null, error: 'O conteúdo do arquivo anexado é inválido.' };
  }

  if (data.length > MAX_ATTACHMENT_BASE64_LENGTH) {
    return {
      attachment: null,
      error: 'O arquivo anexado excede o limite de 5 MB.',
    };
  }

  const rawName = typeof obj.name === 'string' ? obj.name : 'documento';
  const safeName = rawName.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 120) || 'documento';

  return {
    attachment: {
      name: safeName,
      mimeType: mimeType as AllowedAttachmentMime,
      size: typeof obj.size === 'number' && obj.size >= 0 ? obj.size : 0,
      data,
    },
  };
}

// # aqui eu fiz a inicialização do servidor Express e a rota POST /api/simulate
async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.post('/api/simulate', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'A chave de API do Gemini não está configurada no servidor.',
        });
      }

      const cenario = typeof req.body?.cenario === 'string' ? req.body.cenario.trim() : '';
      const { attachment, error: attachmentError } = validateAttachment(req.body?.anexo);

      if (attachmentError) {
        return res.status(400).json({ error: attachmentError });
      }

      if (!cenario && !attachment) {
        return res.status(400).json({
          error: 'Descreva um cenário ou anexe um documento financeiro para iniciar a simulação.',
        });
      }

      if (cenario.length > 1500) {
        return res.status(400).json({
          error: 'O texto informado excede o limite de 1500 caracteres.',
        });
      }

      const rawActions: unknown[] = Array.isArray(req.body?.acoesAplicadas)
        ? req.body.acoesAplicadas
        : [];
      const acoesAplicadas: AppliedAction[] = rawActions
        .slice(0, 8)
        .map((item, idx) => {
          const obj = item as Partial<AppliedAction>;
          return {
            id: typeof obj?.id === 'string' ? obj.id : `act-${idx + 1}`,
            acao: typeof obj?.acao === 'string' ? obj.acao.trim().slice(0, 600) : '',
            noTitulo: typeof obj?.noTitulo === 'string' ? obj.noTitulo.trim().slice(0, 150) : '',
          };
        })
        .filter((a) => a.acao.length > 0);

      // Only run text-only vague check when there is NO attached document
      if (acoesAplicadas.length === 0 && !attachment) {
        const vagueError = isObviouslyVague(cenario);
        if (vagueError) {
          return res.json({
            erro: vagueError,
            cenario_resumo: '',
            dados_documento: [],
            areas: [],
            nos: [],
            conexoes: [],
          } satisfies SimulationResult);
        }
      }

      const effectiveScenario =
        cenario ||
        'Analisar os dados financeiros do documento anexado e simular os principais impactos no negócio.';

      // ## aqui eu fiz o reforço para obrigar a IA a usar só números reais do arquivo enviado sem inventar estimativas
      const documentGuidance = attachment
        ? `\n\nINSTRUÇÃO OBRIGATÓRIA PARA O DOCUMENTO ANEXADO (${attachment.name}):
1. Siga estritamente os números impressos no documento (custos, preços, impostos, quantidades, prazos, receita, lucro/prejuízo) e eventuais valores declarados no texto do usuário. É PROIBIDO inventar números, estimativas ou premissas financeiras não presentes no arquivo.
2. Todos os cálculos de custo, margem, ponto de equilíbrio, lucro e impacto no caixa devem usar exclusivamente os valores reais extraídos do documento em toda a simulação (1º, 2º e 3º grau).
3. Se o documento estiver ilegível, cortado ou faltar algum dado necessário para efetuar esses cálculos sem inventar valores, preencha "erro" informando exatamente quais dados estão ausentes ou ilegíveis.`
        : '';

      const prompt =
        acoesAplicadas.length > 0
          ? `Cenário/decisão original: "${effectiveScenario}"

Contramedidas acumuladas aplicadas pelo usuário (todas estão em vigor simultaneamente):
${acoesAplicadas
  .map(
    (a, idx) =>
      `${idx + 1}. ${a.acao}${a.noTitulo ? ` (em resposta a "${a.noTitulo}")` : ''}`
  )
  .join('\n')}

Simule o NOVO efeito dominó em 3 graus considerando que o cenário original aconteceu${
              attachment ? ' (usando os números reais do documento anexado)' : ''
            }, mas TODAS estas contramedidas foram aplicadas em conjunto.${documentGuidance}`
          : `Analise o seguinte cenário, decisão ou dúvida e mapeie a cadeia de consequências em 3 graus:

"${effectiveScenario}"${documentGuidance}`;

      const result = await generateSimulation(prompt, attachment);
      return res.json(result);
    } catch (err: unknown) {
      console.error('Erro ao simular consequências:', err);
      const friendly = formatFriendlyApiError(err);
      return res.status(friendly.status).json({
        error: friendly.message,
      });
    }
  });

  // # aqui eu fiz o schema e a instrução do módulo de Acompanhamento Contínuo (Plano de Ação + Score de Risco 0..100)
  const MONITORING_SYSTEM_INSTRUCTION = `Você é o consultor de monitoramento contínuo do "CCQ AI — Simulador de Consequências".
Sua função é avaliar o nível numérico de risco de um cenário de negócio (de 0 a 100), gerar um Plano de Ação Inicial prático dentro do prazo escolhido e reavaliar o risco continuamente a cada atualização enviada pelo usuário.

ESCALA OBRIGATÓRIA DE RISCO (0 a 100):
- 71 a 100 -> "grau_3" (Grau 3 - Risco Crítico: ameaça alta ou descontrole evidente)
- 46 a 70  -> "grau_2" (Grau 2 - Atenção: riscos relevantes ainda ativos)
- 26 a 45  -> "grau_1" (Grau 1 - Controlado: risco moderado/baixo em trajetória de controle)
- 0 a 25   -> "zona_segura" (Zona Segura: cenário estabilizado, risco sob controle ou oportunidade consolidada)

REGRAS:
1. Responda sempre em Português do Brasil claro, direto e executivo.
2. O status retornado deve corresponder exatamente à faixa da pontuação numérica.
3. Ao receber atualizações positivas (ex.: aumento de receita, redução de custos, contrato fechado, etapas do plano concluídas), reduza a pontuação de risco proporcionalmente. Ao receber atualizações negativas, aumente ou mantenha o risco com justificativa clara.
4. Quando a pontuação cair para 25 ou menos ("zona_segura"), preencha "parecerFinal" com um parecer executivo claro resumindo a evolução e a estabilização na Zona Segura.`;

  const MONITORING_INIT_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      pontuacaoInicial: {
        type: Type.INTEGER,
        description: 'Pontuação inicial de risco de 0 a 100.',
      },
      statusInicial: {
        type: Type.STRING,
        enum: ['grau_3', 'grau_2', 'grau_1', 'zona_segura'],
      },
      analiseInicial: {
        type: Type.STRING,
        description: 'Diagnóstico curto de 1 a 2 frases para o marco Início na linha do tempo.',
      },
      planoAcao: {
        type: Type.ARRAY,
        description: 'Lista de 3 a 5 etapas práticas ordenadas para reduzir o risco dentro do prazo.',
        items: {
          type: Type.OBJECT,
          properties: {
            titulo: { type: Type.STRING },
            descricao: { type: Type.STRING },
          },
          required: ['titulo', 'descricao'],
        },
      },
    },
    required: ['pontuacaoInicial', 'statusInicial', 'analiseInicial', 'planoAcao'],
  };

  const MONITORING_UPDATE_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      pontuacaoRisco: {
        type: Type.INTEGER,
        description: 'Nova pontuação de risco de 0 a 100 após analisar histórico + novo dado.',
      },
      status: {
        type: Type.STRING,
        enum: ['grau_3', 'grau_2', 'grau_1', 'zona_segura'],
      },
      analiseIa: {
        type: Type.STRING,
        description: 'Comentário objetivo de 1 a 2 frases explicando o impacto da atualização no risco.',
      },
      parecerFinal: {
        type: Type.STRING,
        nullable: true,
        description:
          'Parecer final de conclusão quando o cenário atingir a Zona Segura (pontuação <= 25); caso contrário, null.',
      },
    },
    required: ['pontuacaoRisco', 'status', 'analiseIa', 'parecerFinal'],
  };

  function scoreToRiskStatus(score: number): RiskStatus {
    if (score <= 25) return 'zona_segura';
    if (score <= 45) return 'grau_1';
    if (score <= 70) return 'grau_2';
    return 'grau_3';
  }

  // ## aqui eu fiz a rota que inicializa o acompanhamento gerando a nota de risco inicial e o Plano de Ação
  app.post('/api/monitoring/init', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'A chave de API do Gemini não está configurada no servidor.',
        });
      }

      const titulo = typeof req.body?.titulo === 'string' ? req.body.titulo.trim().slice(0, 200) : '';
      const cenarioResumo =
        typeof req.body?.cenarioResumo === 'string' ? req.body.cenarioResumo.trim().slice(0, 800) : '';
      const prazoEstimado =
        typeof req.body?.prazoEstimado === 'string' ? req.body.prazoEstimado.trim().slice(0, 40) : '6 meses';

      if (!titulo && !cenarioResumo) {
        return res.status(400).json({ error: 'Cenário inválido para iniciar acompanhamento.' });
      }

      const rawNos = Array.isArray(req.body?.nos) ? req.body.nos.slice(0, 12) : [];
      const nosTexto = rawNos
        .map((n: Partial<ConsequenceNode>) => {
          const g = Number(n?.grau) || 1;
          const area = String(n?.area || '').slice(0, 40);
          const tit = String(n?.titulo || '').slice(0, 140);
          const imp = String(n?.impacto || '').slice(0, 20);
          const sev = String(n?.severidade || '').slice(0, 20);
          const acao = String(n?.acao_recomendada || '').slice(0, 240);
          return `- Grau ${g} | ${area} | ${tit} (${imp}, severidade ${sev}) -> Ação sugerida: ${acao}`;
        })
        .join('\n');

      const rawActions = Array.isArray(req.body?.acoesAplicadas) ? req.body.acoesAplicadas.slice(0, 8) : [];
      const acoesTexto =
        rawActions.length > 0
          ? rawActions
              .map((a: Partial<AppliedAction>, i: number) => `${i + 1}. ${String(a?.acao || '').slice(0, 300)}`)
              .join('\n')
          : 'Nenhuma contramedida aplicada ainda.';

      const prompt = `Cenário monitorado: "${titulo || cenarioResumo}"
Resumo da simulação: "${cenarioResumo}"
Prazo estimado definido pelo usuário: ${prazoEstimado}

Consequências mapeadas na simulação:
${nosTexto || 'Não detalhado.'}

Contramedidas já aplicadas:
${acoesTexto}

Calcule a pontuação inicial de risco (0 a 100), defina o status correspondente, escreva um diagnóstico inicial curto para o marco "Início" e gere um Plano de Ação Inicial com 4 etapas práticas compatíveis com o prazo de ${prazoEstimado}.`;

      const response = await callGeminiResilient(
        { parts: [{ text: prompt }] },
        MONITORING_SYSTEM_INSTRUCTION,
        MONITORING_INIT_SCHEMA
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Resposta vazia ao gerar plano de ação.');
      }

      const parsed = JSON.parse(rawText) as MonitoringInitResponse;
      const clampedScore = Math.max(0, Math.min(100, Math.round(Number(parsed.pontuacaoInicial) || 65)));
      const normalizedStatus = scoreToRiskStatus(clampedScore);

      const planoAcao = (Array.isArray(parsed.planoAcao) ? parsed.planoAcao : [])
        .map((step) => ({
          titulo: String(step?.titulo || '').trim().slice(0, 120),
          descricao: String(step?.descricao || '').trim().slice(0, 400),
        }))
        .filter((step) => step.titulo && step.descricao)
        .slice(0, 6);

      return res.json({
        pontuacaoInicial: clampedScore,
        statusInicial: normalizedStatus,
        analiseInicial:
          String(parsed.analiseInicial || '').trim() ||
          'Ponto de partida registrado com base nos riscos identificados na simulação.',
        planoAcao:
          planoAcao.length > 0
            ? planoAcao
            : [
                {
                  titulo: 'Revisar indicadores financeiros prioritários',
                  descricao: 'Acompanhar semanalmente receita, margem e fluxo de caixa ligados à decisão.',
                },
              ],
      } satisfies MonitoringInitResponse);
    } catch (err: unknown) {
      console.error('Erro ao inicializar acompanhamento:', err);
      const friendly = formatFriendlyApiError(err);
      return res.status(friendly.status).json({ error: friendly.message });
    }
  });

  // ## aqui eu fiz a rota que analisa cada novo check-in do usuário e recalcula o risco para o gráfico
  app.post('/api/monitoring/update', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'A chave de API do Gemini não está configurada no servidor.',
        });
      }

      const titulo = typeof req.body?.titulo === 'string' ? req.body.titulo.trim().slice(0, 200) : '';
      const cenarioResumo =
        typeof req.body?.cenarioResumo === 'string' ? req.body.cenarioResumo.trim().slice(0, 800) : '';
      const prazoEstimado =
        typeof req.body?.prazoEstimado === 'string' ? req.body.prazoEstimado.trim().slice(0, 40) : '6 meses';
      const novaAtualizacao =
        typeof req.body?.novaAtualizacao === 'string' ? req.body.novaAtualizacao.trim() : '';

      if (!novaAtualizacao || novaAtualizacao.length < 3) {
        return res.status(400).json({
          error: 'Descreva a atualização ou novo dado antes de enviar o check-in.',
        });
      }

      if (novaAtualizacao.length > 1000) {
        return res.status(400).json({
          error: 'A atualização excede o limite de 1000 caracteres.',
        });
      }

      const rawHistorico = Array.isArray(req.body?.historico) ? req.body.historico.slice(-20) : [];
      const historicoTexto = rawHistorico
        .map((h: { rotulo?: string; pontuacaoRisco?: number; relatoUsuario?: string; analiseIa?: string }) => {
          return `- ${String(h?.rotulo || 'Marco').slice(0, 50)} (Risco ${Number(h?.pontuacaoRisco) || 0}/100): Relato="${String(h?.relatoUsuario || '').slice(0, 300)}" | Análise="${String(h?.analiseIa || '').slice(0, 300)}"`;
        })
        .join('\n');

      const rawPlano = Array.isArray(req.body?.planoAcao) ? req.body.planoAcao.slice(0, 10) : [];
      const planoTexto = rawPlano
        .map((p: { titulo?: string; concluida?: boolean }) => {
          return `- [${p?.concluida ? 'CONCLUÍDA' : 'PENDENTE'}] ${String(p?.titulo || '').slice(0, 120)}`;
        })
        .join('\n');

      const prompt = `Cenário acompanhado: "${titulo}"
Resumo base: "${cenarioResumo}"
Prazo estimado: ${prazoEstimado}

Progresso do Plano de Ação:
${planoTexto || 'Sem etapas listadas.'}

Histórico completo até agora:
${historicoTexto || 'Apenas início registrado.'}

NOVA ATUALIZAÇÃO ENVIADA PELO USUÁRIO:
"${novaAtualizacao}"

Com base em TODO o histórico acima, no progresso do plano de ação e neste novo dado:
1. Calcule a nova pontuação de risco (0 a 100).
2. Defina o status correspondente (<= 25 é "zona_segura").
3. Escreva um comentário direto explicando a evolução do risco.
4. Se a nova pontuação for <= 25 ("zona_segura"), gere o "parecerFinal" celebrando/consolidando o encerramento seguro do cenário; caso contrário, retorne parecerFinal como null.`;

      const response = await callGeminiResilient(
        { parts: [{ text: prompt }] },
        MONITORING_SYSTEM_INSTRUCTION,
        MONITORING_UPDATE_SCHEMA
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Resposta vazia ao reavaliar risco.');
      }

      const parsed = JSON.parse(rawText) as MonitoringUpdateResponse;
      const clampedScore = Math.max(0, Math.min(100, Math.round(Number(parsed.pontuacaoRisco) ?? 50)));
      const normalizedStatus = scoreToRiskStatus(clampedScore);

      let parecerFinal: string | null = null;
      if (normalizedStatus === 'zona_segura') {
        const rawParecer =
          typeof parsed.parecerFinal === 'string' && parsed.parecerFinal.trim().toLowerCase() !== 'null'
            ? parsed.parecerFinal.trim()
            : '';
        parecerFinal =
          rawParecer ||
          'O cenário atingiu a Zona Segura com risco controlado. Continue acompanhando periodicamente os indicadores-chave para manter a estabilidade.';
      }

      return res.json({
        pontuacaoRisco: clampedScore,
        status: normalizedStatus,
        analiseIa:
          String(parsed.analiseIa || '').trim() ||
          'Atualização registrada e índice de risco recalculado com base no novo cenário.',
        parecerFinal,
      } satisfies MonitoringUpdateResponse);
    } catch (err: unknown) {
      console.error('Erro ao atualizar acompanhamento:', err);
      const friendly = formatFriendlyApiError(err);
      return res.status(friendly.status).json({ error: friendly.message });
    }
  });

  // ## aqui eu fiz a integração do Vite em desenvolvimento e o serviço dos arquivos compilados em produção
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CCQ AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
