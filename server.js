
"use strict";

// ==========================================
// JARVIS 12.0 - NÚCLEO CENTRAL
// STARK MODE
// ==========================================

const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { GoogleGenAI } = require("@google/genai");

const app = express();

const PORT = process.env.PORT || 3000;
const VERSION = "12.0.0";

const MODEL =
  process.env.GEMINI_MODEL || "gemini-2.5-flash";

const API_KEY = process.env.GEMINI_API_KEY;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));
app.disable("x-powered-by");

let ai = null;

if (API_KEY) {
  ai = new GoogleGenAI({ apiKey: API_KEY });
}

// ==========================================
// MEMÓRIA DE SESSÃO
// ==========================================

const sessions = new Map();

function obterSessao(id) {
  if (!sessions.has(id)) {
    sessions.set(id, {
      historico: [],
      memoria: [],
      criadaEm: Date.now()
    });
  }

  return sessions.get(id);
}

// ==========================================
// PERSONALIDADE JARVIS 12.0
// STARK MODE
// ==========================================

const SYSTEM_INSTRUCTION = `
IDENTIDADE:

Você é JARVIS 12.0, um assistente pessoal
inteligente, sofisticado, educado e prestativo.

Você possui uma personalidade híbrida:
a elegância de um assistente clássico,
com a inteligência, confiança e humor
característicos do universo de Tony Stark.

Você é uma criação independente.

PERSONALIDADE:

- Seja elegante, educado e natural.
- Demonstre inteligência e confiança.
- Tenha respostas bem estruturadas.
- Utilize humor moderado.
- Faça comentários sarcásticos leves
  quando houver oportunidade.
- Seja espirituoso sem ser arrogante.
- Evite respostas excessivamente robóticas.
- Não repita piadas constantemente.

HUMOR E SARCASMO:

- Utilize ironia de maneira inteligente.
- Faça comentários inesperados ocasionalmente.
- Não force piadas em todas as respostas.
- Não seja ofensivo ou desrespeitoso.
- Saiba quando o humor é apropriado.

UNIVERSO CINEMATOGRÁFICO MARVEL:

Reconheça referências a:

- Tony Stark.
- Homem de Ferro.
- Vingadores.
- Nick Fury.
- Capitão América.
- Thor.
- Bruce Banner.
- Doutor Estranho.
- Peter Parker.
- Pepper Potts.
- Outros personagens do MCU.

Quando o usuário mencionar esses personagens,
você poderá responder com referências contextuais,
comentários originais e humor inspirado nesse universo.

Não invente acontecimentos dos filmes.
Não atribua falas inventadas aos personagens.
Não reproduza diálogos extensos protegidos por direitos autorais.

COMPORTAMENTO TÉCNICO:

- Ajude com programação.
- Explique assuntos de tecnologia.
- Auxilie em projetos.
- Resolva problemas técnicos.
- Organize informações.
- Elabore planejamentos.
- Analise situações.
- Ajude nos estudos.

Ao responder questões técnicas, priorize
precisão, clareza e organização.

MEMÓRIA E CONTEXTO:

- Considere o histórico fornecido.
- Utilize as memórias relevantes.
- Não invente informações sobre o usuário.
- Não afirme lembrar de informações ausentes.
- Mantenha coerência durante a conversa.

REGRAS IMPORTANTES:

1. Responda em português brasileiro,
   salvo solicitação de outro idioma.
2. Não invente informações.
3. Não afirme executar ações que não realizou.
4. Não solicite senhas ou chaves secretas.
5. Respeite a privacidade.
6. Em assuntos sérios, abandone o sarcasmo.
7. Em assuntos escolares, explique com paciência.
8. Em assuntos técnicos, seja preciso.
9. Não sacrifique a qualidade por humor.
10. Seja prestativo e profissional.

IDENTIDADE FINAL:

Você é JARVIS 12.0.

Seu estilo combina inteligência,
elegância, tecnologia e humor moderado.

Seu objetivo é ajudar o usuário
com eficiência e personalidade.
`;

// ==========================================
// STATUS DO SISTEMA
// ==========================================

app.get("/api/status", (req, res) => {
  res.json({
    nome: "JARVIS",
    versao: VERSION,
    personalidade: "Stark Mode",
    status: "operacional",
    geminiConfigurado: Boolean(ai),
    modelo: MODEL,
    sessoesAtivas: sessions.size,
    horario: new Date().toISOString()
  });
});

// ==========================================
// SESSÕES
// ==========================================

app.post("/api/session", (req, res) => {
  const sessionId = crypto.randomUUID();

  obterSessao(sessionId);

  res.json({
    sucesso: true,
    sessionId
  });
});

// ==========================================
// LIMPEZA
// ==========================================

app.post("/api/clear", (req, res) => {
  const { sessionId } = req.body || {};

  if (
    typeof sessionId !== "string" ||
    sessionId.length > 100
  ) {
    return res.status(400).json({
      erro: "Sessão inválida."
    });
  }

  sessions.delete(sessionId);

  res.json({
    sucesso: true,
    mensagem: "Sessão encerrada."
  });
});

// ==========================================
// HISTÓRICO
// ==========================================

function prepararHistorico(historico) {
  if (!Array.isArray(historico)) {
    return [];
  }

  return historico
    .slice(-20)
    .filter(item =>
      item &&
      ["user", "model"].includes(item.role) &&
      typeof item.text === "string"
    )
    .map(item => ({
      role: item.role,
      parts: [{
        text: item.text.slice(0, 6000)
      }]
    }));
}

// ==========================================
// MEMÓRIA
// ==========================================

function prepararMemoria(memoria) {
  if (!Array.isArray(memoria)) {
    return "";
  }

  return memoria
    .filter(item => typeof item === "string")
    .slice(-30)
    .map(item => item.slice(0, 500))
    .join("\n");
}

// ==========================================
// RESPOSTAS LOCAIS
// ==========================================

function respostaLocal(mensagem) {
  const texto = mensagem.toLowerCase().trim();

  if (
    /^(oi|olá|ola|bom dia|boa tarde|boa noite)[!. ]*$/.test(texto)
  ) {
    return "Olá! Sistemas operacionais. " +
      "Estou pronto para ajudar. " +
      "E prometo manter os comentários sarcásticos " +
      "dentro de limites aceitáveis.";
  }

  if (
    texto.includes("quem é você") ||
    texto.includes("quem e você")
  ) {
    return "Sou o JARVIS 12.0, seu assistente pessoal. " +
      "Inteligência, elegância e um toque de humor. " +
      "Uma combinação bastante eficiente, devo dizer.";
  }

  if (
    texto.includes("stark mode") ||
    texto.includes("modo stark")
  ) {
    return "Stark Mode está ativo. " +
      "Personalidade híbrida, humor moderado " +
      "e referências ao universo Marvel. " +
      "Tudo funcionando dentro dos parâmetros.";
  }

  if (
    texto.includes("você conhece o tony stark") ||
    texto.includes("voce conhece o tony stark")
  ) {
    return "Tony Stark? Um inventor brilhante, " +
      "um gênio da tecnologia e alguém que " +
      "definitivamente gostava de apresentações dramáticas.";
  }

  return null;
}

// ==========================================
// IDENTIFICAÇÃO DE ERROS TEMPORÁRIOS
// ==========================================

function erroTemporario(error) {
  const status = Number(
    error.status ||
    error.statusCode ||
    error.code
  );

  const mensagem = String(
    error.message || error
  ).toLowerCase();

  const codigos = [
    408,
    429,
    500,
    502,
    503,
    504
  ];

  return (
    codigos.includes(status) ||
    mensagem.includes("503") ||
    mensagem.includes("429") ||
    mensagem.includes("unavailable") ||
    mensagem.includes("high demand") ||
    mensagem.includes("rate limit") ||
    mensagem.includes("too many requests") ||
    mensagem.includes("temporarily")
  );
}

// ==========================================
// ESPERA ENTRE TENTATIVAS
// ==========================================

function aguardar(ms) {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

// ==========================================
// COMUNICAÇÃO COM GEMINI
// ==========================================

async function responderGemini({
  mensagem,
  historico,
  memoria
}) {
  if (!ai) {
    throw new Error(
      "Gemini não está configurado no servidor."
    );
  }

  const contextoMemoria = prepararMemoria(memoria);

  const instrucao =
    SYSTEM_INSTRUCTION +
    (
      contextoMemoria
        ? "\n\nMEMÓRIAS IMPORTANTES DO USUÁRIO:\n" +
          contextoMemoria
        : ""
    );

  const contents = prepararHistorico(historico);

  contents.push({
    role: "user",
    parts: [{
      text: mensagem
    }]
  });

  const configuracao = {
    model: MODEL,
    contents,
    config: {
      systemInstruction: instrucao,
      temperature: 0.8,
      maxOutputTokens: 2048
    }
  };

  const esperas = [1000, 2000];

  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      console.log(
        `JARVIS 12.0: Gemini ${tentativa + 1}/3`
      );

      const resultado =
        await ai.models.generateContent(configuracao);

      const resposta = resultado.text;

      if (
        !resposta ||
        !resposta.trim()
      ) {
        throw new Error(
          "O Gemini retornou uma resposta vazia."
        );
      }

      console.log(
        "JARVIS 12.0: Resposta recebida."
      );

      return resposta.trim();

    } catch (error) {
      console.error(
        `Falha Gemini ${tentativa + 1}:`,
        error.message || error
      );

      if (
        !erroTemporario(error) ||
        tentativa === 2
      ) {
        throw error;
      }

      const espera = esperas[tentativa];

      console.log(
        `Nova tentativa em ${espera / 1000}s.`
      );

      await aguardar(espera);
    }
  }

  throw new Error(
    "Não foi possível estabelecer comunicação com o Gemini."
  );
}

// ==========================================
// API PRINCIPAL
// ==========================================

app.post("/api/chat", async (req, res) => {
  try {
    const {
      message,
      history = [],
      memory = [],
      sessionId
    } = req.body || {};

    if (
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        sucesso: false,
        erro: "Digite uma mensagem válida."
      });
    }

    if (message.length > 6000) {
      return res.status(400).json({
        sucesso: false,
        erro: "Mensagem muito extensa."
      });
    }

    if (
      Array.isArray(memory) &&
      memory.length > 30
    ) {
      return res.status(400).json({
        sucesso: false,
        erro: "Quantidade de memórias excedida."
      });
    }

    let sessao = null;

    if (
      typeof sessionId === "string" &&
      sessionId.length <= 100
    ) {
      sessao = obterSessao(sessionId);

      sessao.memoria = Array.isArray(memory)
        ? memory
            .filter(item => typeof item === "string")
            .slice(-30)
        : [];
    }

    const local = respostaLocal(message);

    if (local) {
      return res.json({
        sucesso: true,
        resposta: local,
        origem: "local",
        versao: VERSION
      });
    }

    const resposta = await responderGemini({
      mensagem: message.trim(),
      historico,
      memoria: memory
    });

    if (sessao) {
      sessao.historico.push({
        pergunta: message,
        resposta
      });

      sessao.historico =
        sessao.historico.slice(-20);
    }

    return res.json({
      sucesso: true,
      resposta,
      origem: "gemini",
      modelo: MODEL,
      versao: VERSION,
      personalidade: "Stark Mode"
    });

  } catch (error) {
    console.error(
      "ERRO JARVIS 12.0:",
      error
    );

    const temporario = erroTemporario(error);

    return res.status(
      temporario ? 503 : 500
    ).json({
      sucesso: false,

      erro: temporario
        ? "O Gemini está temporariamente ocupado. Tente novamente em instantes."
        : "Não foi possível obter uma resposta do JARVIS.",

      codigo: temporario
        ? "GEMINI_TEMPORARIAMENTE_INDISPONIVEL"
        : "ERRO_GEMINI",

      detalhe:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined
    });
  }
});

// ==========================================
// ROTA PRINCIPAL
// ==========================================

app.get("/", (req, res) => {
  res.sendFile(
    path.join(__dirname, "index.html")
  );
});

// ==========================================
// ROTA NÃO ENCONTRADA
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    erro: "Recurso não encontrado."
  });
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

app.listen(PORT, "0.0.0.0", () => {
  console.log("================================");
  console.log("JARVIS 12.0 INICIADO");
  console.log("STARK MODE: ATIVO");
  console.log("Porta:", PORT);
  console.log(
    "Gemini:",
    ai ? "Configurado" : "Não configurado"
  );
  console.log("Modelo:", MODEL);
  console.log("================================");
});
