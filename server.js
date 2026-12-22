
"use strict";

const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 3000;

const VERSION = "11.0.0";
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const API_KEY = process.env.GEMINI_API_KEY;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.disable("x-powered-by");

// ==========================================
// INICIALIZAÇÃO DO GEMINI
// ==========================================

let ai = null;

if (API_KEY) {
  ai = new GoogleGenAI({ apiKey: API_KEY });
}

// ==========================================
// MEMÓRIA DE SESSÃO DO SERVIDOR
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
// PERSONALIDADE DO JARVIS
// ==========================================

const SYSTEM_INSTRUCTION = `
Você é JARVIS 11.0, um assistente pessoal
inteligente, educado, organizado e técnico.

Sua comunicação deve ser em português brasileiro.

SUAS CAPACIDADES:
- Responder perguntas.
- Explicar assuntos técnicos.
- Ajudar nos estudos.
- Organizar informações.
- Analisar problemas.
- Auxiliar em programação.
- Criar planejamentos.
- Manter contexto das conversas.

REGRAS:
1. Seja natural e objetivo.
2. Não invente informações.
3. Explique assuntos complexos de maneira clara.
4. Considere o histórico e as memórias fornecidas.
5. Não afirme ter executado ações que não realizou.
6. Não solicite senhas ou chaves secretas.
7. Respeite a privacidade do usuário.
8. Informe quando não puder realizar uma tarefa.

Você é o JARVIS, assistente virtual do usuário.
`;

// ==========================================
// STATUS DO SISTEMA
// ==========================================

app.get("/api/status", (req, res) => {
  res.json({
    nome: "JARVIS",
    versao: VERSION,
    status: "operacional",
    geminiConfigurado: Boolean(ai),
    modelo: MODEL,
    sessoesAtivas: sessions.size,
    horario: new Date().toISOString()
  });
});

// ==========================================
// IDENTIFICAÇÃO DE SESSÃO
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
// LIMPEZA DE HISTÓRICO
// ==========================================

app.post("/api/clear", (req, res) => {
  const { sessionId } = req.body || {};

  if (typeof sessionId !== "string") {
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
// PREPARAÇÃO DO HISTÓRICO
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
      parts: [{ text: item.text.slice(0, 6000) }]
    }));
}

// ==========================================
// PREPARAÇÃO DA MEMÓRIA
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

  if (/^(oi|olá|ola|bom dia|boa tarde|boa noite)[!. ]*$/.test(texto)) {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  if (
    texto.includes("quem é você") ||
    texto.includes("quem e você")
  ) {
    return "Sou o JARVIS 11.0, seu assistente pessoal inteligente.";
  }

  return null;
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
    throw new Error("Gemini não está configurado no servidor.");
  }

  const contextoMemoria = prepararMemoria(memoria);

  const instrucao = SYSTEM_INSTRUCTION +
    (contextoMemoria
      ? "\n\nMEMÓRIAS IMPORTANTES DO USUÁRIO:\n" + contextoMemoria
      : "");

  const contents = prepararHistorico(historico);

  contents.push({
    role: "user",
    parts: [{ text: mensagem }]
  });

  const resultado = await ai.models.generateContent({
    model: MODEL,
    contents,
    config: {
      systemInstruction: instrucao,
      temperature: 0.7,
      maxOutputTokens: 2048
    }
  });

  const resposta = resultado.text;

  if (!resposta || !resposta.trim()) {
    throw new Error("O Gemini retornou uma resposta vazia.");
  }

  return resposta.trim();
}

// ==========================================
// API PRINCIPAL DE CHAT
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
        erro: "Digite uma mensagem válida."
      });
    }

    if (message.length > 6000) {
      return res.status(400).json({
        erro: "Mensagem muito extensa."
      });
    }

    if (Array.isArray(memory) && memory.length > 30) {
      return res.status(400).json({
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
        ? memory.slice(-30)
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
      historico: history,
      memoria: memory
    });

    if (sessao) {
      sessao.historico.push({
        pergunta: message,
        resposta
      });

      sessao.historico = sessao.historico.slice(-20);
    }

    return res.json({
      sucesso: true,
      resposta,
      origem: "gemini",
      modelo: MODEL,
      versao: VERSION
    });

  } catch (error) {
    console.error("ERRO GEMINI:", error);

    return res.status(500).json({
      sucesso: false,
      erro: "Não foi possível obter uma resposta do JARVIS.",
      detalhe: process.env.NODE_ENV === "development"
        ? error.message
        : undefined
    });
  }
});

// ==========================================
// ROTA PRINCIPAL
// ==========================================

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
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
  console.log("JARVIS 11.0 INICIADO");
  console.log("Porta:", PORT);
  console.log("Gemini:", ai ? "Configurado" : "Não configurado");
  console.log("Modelo:", MODEL);
  console.log("================================");
});
