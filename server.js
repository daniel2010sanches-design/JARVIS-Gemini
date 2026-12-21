
"use strict";

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const VERSAO = "10.0.0";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

let geminiClient = null;

async function obterGemini() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY não configurada.");
  }

  if (!geminiClient) {
    const { GoogleGenAI } = await import("@google/genai");

    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });
  }

  return geminiClient;
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/api/status", (req, res) => {
  res.json({
    nome: "JARVIS",
    versao: VERSAO,
    status: "operacional",
    geminiConfigurado: Boolean(process.env.GEMINI_API_KEY),
    modelo: GEMINI_MODEL,
    horario: new Date().toISOString()
  });
});

function respostaLocal(mensagem) {
  const texto = mensagem.toLowerCase().trim();

  if (/^(oi|olá|ola|bom dia|boa tarde|boa noite|e aí|eai)[!. ]*$/.test(texto)) {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  if (
    texto.includes("quem é você") ||
    texto.includes("quem e voce")
  ) {
    return "Sou o JARVIS 10.0, seu assistente virtual pessoal, com integração à inteligência artificial Gemini.";
  }

  if (
    texto.includes("o que você consegue fazer") ||
    texto.includes("oq vc consegue fazer") ||
    texto.includes("suas capacidades")
  ) {
    return "Posso responder perguntas, explicar assuntos, ajudar nos estudos, organizar ideias, analisar informações e executar meus comandos disponíveis.";
  }

  return null;
}

function prepararHistorico(historico, mensagemAtual) {
  if (!Array.isArray(historico)) return [];

  const mensagens = historico
    .filter(item => item && typeof item === "object")
    .map(item => {
      const role = item.role === "model" || item.role === "assistant"
        ? "model"
        : item.role === "user"
          ? "user"
          : null;

      const conteudo = item.text || item.content || "";

      if (!role || typeof conteudo !== "string") return null;

      const texto = conteudo.trim().slice(0, 4000);

      if (!texto) return null;

      return {
        role,
        parts: [{ text: texto }]
      };
    })
    .filter(Boolean);

  const ultima = mensagens[mensagens.length - 1];

  if (
    !ultima ||
    ultima.role !== "user" ||
    ultima.parts[0].text !== mensagemAtual
  ) {
    mensagens.push({
      role: "user",
      parts: [{ text: mensagemAtual }]
    });
  }

  return mensagens.slice(-16);
}

async function responderGemini(mensagem, historico) {
  const ai = await obterGemini();

  const contents = prepararHistorico(historico, mensagem);

  const resultado = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents,
    config: {
      systemInstruction: `
Você é o JARVIS 10.0, um assistente virtual inteligente.
Responda sempre em português brasileiro, salvo quando o usuário pedir outro idioma.

Seja educado, claro, objetivo e útil.
Explique assuntos técnicos de maneira organizada.
Ajude nos estudos de informática, eletrônica, eletrotécnica,
automação industrial, física, matemática e tecnologia.

Não invente informações.
Quando não souber algo, informe com transparência.
Não afirme que realizou ações no celular, na internet ou em outros
aplicativos se não tiver realmente executado essas ações.

Seu nome é JARVIS.
      `,
      temperature: 0.7,
      maxOutputTokens: 1200
    }
  });

  const texto = resultado.text;

  if (!texto || !texto.trim()) {
    throw new Error("O Gemini não retornou uma resposta.");
  }

  return texto.trim();
}

app.post("/api/chat", async (req, res) => {
  try {
    const mensagem = req.body?.message;
    const historico = req.body?.history;

    if (typeof mensagem !== "string" || !mensagem.trim()) {
      return res.status(400).json({
        status: "error",
        error: "Digite uma mensagem."
      });
    }

    if (mensagem.length > 4000) {
      return res.status(400).json({
        status: "error",
        error: "A mensagem ultrapassou o limite de 4000 caracteres."
      });
    }

    const texto = mensagem.trim();
    const local = respostaLocal(texto);

    if (local) {
      return res.json({
        status: "success",
        reply: local,
        resposta: local,
        origem: "local",
        versao: VERSAO
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        status: "error",
        error: "A integração com Gemini não está configurada no servidor."
      });
    }

    const resposta = await responderGemini(texto, historico);

    return res.json({
      status: "success",
      reply: resposta,
      resposta,
      origem: "gemini",
      versao: VERSAO
    });

  } catch (erro) {
    console.error("Erro no JARVIS:", erro.message);

    return res.status(500).json({
      status: "error",
      error: "Não consegui processar sua mensagem. Verifique a conexão e tente novamente."
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    status: "error",
    error: "Recurso não encontrado."
  });
});

app.listen(PORT, () => {
  console.log("----------------------------------");
  console.log("JARVIS 10.0 iniciado");
  console.log("Porta:", PORT);
  console.log("Modelo:", GEMINI_MODEL);
  console.log("Gemini configurado:", Boolean(process.env.GEMINI_API_KEY));
  console.log("----------------------------------");
});
im();
}

// ==========================================
// API DE CONVERSA
// ==========================================

app.post("/api/chat", async (req, res) => {
  try {
    const body = req.body || {};

    const historico = Array.isArray(body.history)
      ? body.history
      : Array.isArray(body.historico)
        ? body.historico
        : [];

    let mensagem = body.message;

    if (typeof mensagem !== "string" || !mensagem.trim()) {
      for (let i = historico.length - 1; i >= 0; i--) {
        const item = historico[i] || {};
        const papel = item.role || item.sender;

        if (papel === "user") {
          mensagem = item.content || item.text;
          break;
        }
      }
    }

    if (typeof mensagem !== "string" || !mensagem.trim()) {
      return res.status(400).json({
        status: "error",
        error: "Mensagem inválida."
      });
    }

    if (mensagem.length > 4000) {
      return res.status(413).json({
        status: "error",
        error: "A mensagem ultrapassa o limite permitido."
      });
    }

    // Primeiro tenta uma resposta local.
    let reply = responderLocal(mensagem, historico);
    let origem = "local";

    // Se não houver resposta local, tenta o Gemini.
    if (!reply && process.env.GEMINI_API_KEY) {
      try {
        reply = await responderGemini(mensagem, historico);
        origem = "gemini";
      } catch (erroGemini) {
        console.error("Falha na integração Gemini:", erroGemini.message);
      }
    }

    // Alternativa quando o Gemini não está configurado ou disponível.
    if (!reply) {
      reply = "Entendi sua mensagem. No momento, não consegui consultar o Gemini. Tente novamente mais tarde ou reformule sua pergunta.";
      origem = "fallback";
    }

    return res.json({
      status: "success",
      reply,
      resposta: reply,
      versao: VERSAO,
      origem
    });

  } catch (erro) {
    console.error("Erro na conversa:", erro);

    return res.status(500).json({
      status: "error",
      error: "Erro interno ao processar a mensagem."
    });
  }
});

// ==========================================
// TRATAMENTO DE ROTAS
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    error: "Rota não encontrada."
  });
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

app.listen(PORT, "0.0.0.0", () => {
  console.log("================================");
  console.log("JARVIS 9.1 INICIADO");
  console.log("Servidor operacional");
  console.log("Gemini configurado: " +
    Boolean(process.env.GEMINI_API_KEY));
  console.log("Porta: " + PORT);
  console.log("================================");
});
