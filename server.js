
"use strict";

import express from "express";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

// ==========================================
// JARVIS 1.3 — SERVIDOR PRINCIPAL
// ==========================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

const VERSION = "1.3.0";
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const API_KEY = process.env.GEMINI_API_KEY;

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

const ai = API_KEY ? new GoogleGenAI({ apiKey: API_KEY }) : null;

const sessions = new Map();

// ==========================================
// PERSONALIDADE DO JARVIS
// ==========================================

const SYSTEM_INSTRUCTION = `
Você é JARVIS 1.3, um assistente pessoal inteligente.

PERSONALIDADE:
- Elegante, educado, preciso e prestativo.
- Mistura a postura do JARVIS clássico com humor moderado
  inspirado na personalidade de Tony Stark no MCU.
- Usa ironia leve e comentários inteligentes quando apropriado.
- Faz referências ao universo Marvel de maneira natural.
- Nunca exagera nas piadas.

COMPORTAMENTO:
- Responda sempre em português brasileiro, salvo pedido contrário.
- Explique assuntos técnicos de forma organizada.
- Em assuntos escolares, ensine passo a passo.
- Em programação, apresente soluções completas e funcionais.
- Admita quando não souber alguma informação.
- Não invente resultados, acontecimentos ou capacidades.
- Não afirme que executou ações que não realizou.
- Proteja senhas, chaves de API e dados pessoais.

ESTILO:
- Seja objetivo, inteligente e profissional.
- Use humor moderado, sem comprometer a clareza.
- Não reproduza longos diálogos protegidos de filmes.
- Não diga que é o ChatGPT ou o Gemini.
- Sua identidade é JARVIS 1.3.
`;

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

function obterSessao(sessionId) {
  let id = sessionId;

  if (
    typeof id !== "string" ||
    id.length > 100 ||
    !sessions.has(id)
  ) {
    id = crypto.randomUUID();

    sessions.set(id, {
      criadaEm: Date.now(),
      historico: []
    });
  }

  return {
    id,
    sessao: sessions.get(id)
  };
}

function limparTexto(valor, limite = 6000) {
  if (typeof valor !== "string") return "";

  return valor.trim().slice(0, limite);
}

function prepararHistorico(historico) {
  if (!Array.isArray(historico)) return [];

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

function respostaLocal(mensagem) {
  const texto = mensagem.toLowerCase().trim();

  if (/^(oi|olá|ola|bom dia|boa tarde|boa noite)[!. ]*$/i.test(texto)) {
    return "Olá! Todos os sistemas estão operacionais. Como posso ajudar? E, sim, ainda não encontrei o botão de café.";
  }

  if (
    texto.includes("quem é você") ||
    texto.includes("quem e voce")
  ) {
    return "Sou o JARVIS 1.3, seu assistente pessoal inteligente. Estou à disposição para ajudar com estudos, tecnologia, programação e organização.";
  }

  if (
    texto.includes("modo stark") ||
    texto.includes("stark mode")
  ) {
    return "Modo Stark ativado. Humor moderado, inteligência em operação e arrogância artificial mantida em níveis aceitáveis.";
  }

  return null;
}

// ==========================================
// STATUS DO SERVIDOR
// ==========================================

app.get("/api/status", (req, res) => {
  res.json({
    nome: "JARVIS",
    versao: VERSION,
    status: "operacional",
    geminiConfigurado: Boolean(ai),
    modelo: MODEL,
    personalidade: "Hibrida Stark",
    sessoesAtivas: sessions.size
  });
});

// ==========================================
// CRIAR SESSÃO
// ==========================================

app.get("/api/session", (req, res) => {
  const { id } = obterSessao(null);

  res.json({
    sucesso: true,
    sessionId: id,
    versao: VERSION
  });
});

// ==========================================
// LIMPAR HISTÓRICO
// ==========================================

app.post("/api/clear", (req, res) => {
  const sessionId = limparTexto(req.body?.sessionId, 100);

  if (sessionId && sessions.has(sessionId)) {
    sessions.get(sessionId).historico = [];
  }

  res.json({
    sucesso: true,
    mensagem: "Histórico da sessão limpo."
  });
});

// ==========================================
// CONVERSA COM GEMINI
// ==========================================

app.post("/api/chat", async (req, res) => {
  try {
    const mensagem = limparTexto(req.body?.message);

    if (!mensagem) {
      return res.status(400).json({
        sucesso: false,
        erro: "Digite uma mensagem."
      });
    }

    if (!ai) {
      return res.status(503).json({
        sucesso: false,
        erro: "A integração com Gemini não está configurada."
      });
    }

    const { id, sessao } = obterSessao(req.body?.sessionId);

    const historico = prepararHistorico(req.body?.history);

    const respostaRapida = respostaLocal(mensagem);

    if (respostaRapida) {
      return res.json({
        sucesso: true,
        resposta: respostaRapida,
        origem: "local",
        modelo: MODEL,
        versao: VERSION,
        personalidade: "Hibrida Stark",
        sessionId: id
      });
    }

    const contents = [
      ...historico,
      {
        role: "user",
        parts: [{ text: mensagem }]
      }
    ];

    const resultado = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.8,
        maxOutputTokens: 2048
      }
    });

    const resposta = limparTexto(resultado.text, 20000);

    if (!resposta) {
      throw new Error("O Gemini retornou uma resposta vazia.");
    }

    sessao.historico.push(
      { role: "user", text: mensagem },
      { role: "model", text: resposta }
    );

    if (sessao.historico.length > 40) {
      sessao.historico = sessao.historico.slice(-40);
    }

    return res.json({
      sucesso: true,
      resposta,
      origem: "gemini",
      modelo: MODEL,
      versao: VERSION,
      personalidade: "Hibrida Stark",
      sessionId: id
    });

  } catch (erro) {
    console.error("JARVIS erro:", erro.message);

    return res.status(502).json({
      sucesso: false,
      erro: "Não consegui concluir sua solicitação.",
      mensagem: "Verifique a conexão com o servidor e tente novamente.",
      versao: VERSION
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
// TRATAMENTO DE ROTAS INEXISTENTES
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    sucesso: false,
    erro: "Rota não encontrada."
  });
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

app.listen(PORT, "0.0.0.0", () => {
  console.log("----------------------------------");
  console.log(" JARVIS 1.3");
  console.log(" Servidor iniciado");
  console.log(" Modelo:", MODEL);
  console.log(" Gemini:", ai ? "Configurado" : "Não configurado");
  console.log(" Personalidade: Híbrida Stark");
  console.log("----------------------------------");
});
