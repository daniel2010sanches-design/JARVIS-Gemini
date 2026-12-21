
"use strict";

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ==========================================
// CONFIGURAÇÃO DO JARVIS 9.1
// ==========================================

const VERSAO = "9.1";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

let geminiClient = null;

async function obterGemini() {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  if (!geminiClient) {
    const { GoogleGenAI } = await import("@google/genai");

    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });
  }

  return geminiClient;
}

// ==========================================
// STATUS DO SERVIDOR
// ==========================================

app.get("/api/status", (req, res) => {
  res.json({
    nome: "JARVIS",
    versao: VERSAO,
    status: "operacional",
    geminiConfigurado: Boolean(process.env.GEMINI_API_KEY),
    horario: new Date().toISOString()
  });
});

// ==========================================
// NORMALIZAÇÃO
// ==========================================

function normalizar(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\bvc\b/g, "voce")
    .replace(/\bvcs\b/g, "voces")
    .replace(/\boq\b/g, "o que")
    .replace(/\bpq\b/g, "porque")
    .replace(/\btbm\b/g, "tambem")
    .replace(/\bblz\b/g, "beleza");
}

// ==========================================
// BASE DE CONHECIMENTOS
// ==========================================

const conhecimentos = [
  {
    assunto: "motor eletrico",
    palavras: ["motor eletrico", "motores eletricos"],
    funcionamento: "O motor elétrico transforma energia elétrica em energia mecânica por meio da interação de campos magnéticos.",
    caracteristicas: "Existem motores de corrente alternada e contínua, com diferentes construções e aplicações."
  },
  {
    assunto: "motor trifasico",
    palavras: ["motor trifasico", "motores trifasicos"],
    funcionamento: "O motor trifásico utiliza três fases de corrente alternada para produzir um campo magnético girante que movimenta o rotor.",
    caracteristicas: "É muito utilizado na indústria por sua robustez e eficiência."
  },
  {
    assunto: "inversor de frequencia",
    palavras: ["inversor de frequencia", "inversores de frequencia"],
    funcionamento: "O inversor de frequência controla a velocidade de um motor variando a frequência e a tensão fornecidas.",
    caracteristicas: "Seus principais estágios são retificação, barramento CC e inversão por PWM."
  },
  {
    assunto: "soft starter",
    palavras: ["soft starter", "soft starters"],
    funcionamento: "A soft starter controla a tensão durante a partida e a parada de um motor, proporcionando aceleração e desaceleração suaves.",
    caracteristicas: "Ajuda a reduzir a corrente de partida e os impactos mecânicos."
  },
  {
    assunto: "clp",
    palavras: ["clp", "controlador logico programavel"],
    funcionamento: "O CLP recebe sinais de entrada, executa um programa e controla suas saídas.",
    caracteristicas: "É utilizado na automação industrial com sensores, botoeiras e atuadores."
  },
  {
    assunto: "partida de motores",
    palavras: ["partida direta", "estrela triangulo", "partida de motores"],
    funcionamento: "Os métodos de partida determinam como um motor recebe energia para começar a funcionar.",
    caracteristicas: "Entre os métodos estão partida direta, reversão, estrela-triângulo e soft starter."
  },
  {
    assunto: "calorimetria",
    palavras: ["calorimetria", "calor especifico", "trocas de calor"],
    funcionamento: "A calorimetria estuda as trocas de energia térmica entre corpos.",
    caracteristicas: "Uma fórmula importante é Q = m × c × ΔT."
  },
  {
    assunto: "termodinamica",
    palavras: ["termodinamica", "energia interna", "primeira lei"],
    funcionamento: "A termodinâmica estuda as relações entre calor, trabalho, temperatura e energia interna.",
    caracteristicas: "A primeira lei da termodinâmica representa a conservação da energia."
  }
];

function identificarAssunto(texto) {
  for (const item of conhecimentos) {
    if (item.palavras.some(p => texto.includes(p))) {
      return item;
    }
  }

  return null;
}

function recuperarContexto(historico) {
  if (!Array.isArray(historico)) return null;

  for (let i = historico.length - 1; i >= 0; i--) {
    const item = historico[i] || {};
    const papel = item.role || item.sender || "";

    if (papel === "user") {
      const assunto = identificarAssunto(
        normalizar(item.content || item.text || "")
      );

      if (assunto) return assunto;
    }
  }

  return null;
}

function respostaTecnica(texto, historico) {
  const assunto =
    identificarAssunto(texto) || recuperarContexto(historico);

  if (!assunto) return null;

  if (texto.includes("funcionamento") || texto.includes("funciona")) {
    return assunto.funcionamento;
  }

  if (texto.includes("caracteristica")) {
    return assunto.caracteristicas;
  }

  return assunto.funcionamento +
    "\n\nCaracterísticas: " + assunto.caracteristicas;
}

// ==========================================
// RESPOSTAS LOCAIS
// ==========================================

function responderLocal(mensagem, historico) {
  const texto = normalizar(mensagem);

  if (!texto) return null;

  if (
    texto.includes("quem e voce") ||
    texto.includes("qual sua identidade") ||
    texto.includes("se apresente")
  ) {
    return "Sou o JARVIS 9.1, seu assistente virtual pessoal. Estou preparado para conversar, auxiliar nos estudos e utilizar recursos inteligentes.";
  }

  if (
    texto.includes("o que voce faz") ||
    texto.includes("suas capacidades") ||
    texto.includes("quais suas funcoes")
  ) {
    return "Posso conversar, auxiliar nos estudos, reconhecer assuntos técnicos, utilizar comandos personalizados e responder perguntas.";
  }

  if (
    texto === "oi" ||
    texto === "ola" ||
    texto.startsWith("ola jarvis") ||
    texto.startsWith("oi jarvis")
  ) {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  if (texto.includes("bom dia")) {
    return "Bom dia! Todos os sistemas estão operacionais.";
  }

  if (texto.includes("boa tarde")) {
    return "Boa tarde! Estou pronto para ajudar.";
  }

  if (texto.includes("boa noite")) {
    return "Boa noite! Estou à disposição.";
  }

  if (
    texto.includes("obrigado") ||
    texto.includes("obrigada") ||
    texto === "valeu"
  ) {
    return "Disponha! Estou pronto para ajudar.";
  }

  if (
    texto.includes("iniciar estudos") ||
    texto.includes("modo estudos")
  ) {
    return "Modo de estudos ativado! Podemos estudar eletroeletrônica, automação, física e matemática.";
  }

  if (
    texto.includes("que dia e hoje") ||
    texto.includes("data de hoje")
  ) {
    return "Hoje é " + new Date().toLocaleDateString("pt-BR") + ".";
  }

  if (texto.includes("que horas") || texto === "horario atual") {
    return "Agora são " + new Date().toLocaleTimeString("pt-BR") + ".";
  }

  return respostaTecnica(texto, historico);
}

// ==========================================
// PREPARAÇÃO DO HISTÓRICO PARA O GEMINI
// ==========================================

function prepararHistorico(historico, mensagem) {
  if (!Array.isArray(historico)) {
    historico = [];
  }

  const mensagens = historico
    .slice(-12)
    .map(item => {
      const papel = String(item.role || item.sender || "").toLowerCase();

      const role = papel === "user"
        ? "user"
        : ["assistant", "model", "jarvis", "bot"].includes(papel)
          ? "model"
          : null;

      const texto = String(item.content || item.text || "").trim();

      if (!role || !texto) return null;

      return {
        role,
        parts: [{ text: texto.slice(0, 3000) }]
      };
    })
    .filter(Boolean);

  // Evita enviar a mensagem atual duas vezes.
  const ultima = mensagens[mensagens.length - 1];

  if (
    !ultima ||
    ultima.role !== "user" ||
    ultima.parts[0].text !== mensagem.trim()
  ) {
    mensagens.push({
      role: "user",
      parts: [{ text: mensagem.trim().slice(0, 4000) }]
    });
  }

  // O Gemini espera que a conversa comece com uma mensagem do usuário.
  while (mensagens.length && mensagens[0].role !== "user") {
    mensagens.shift();
  }

  // Agrupa mensagens consecutivas do mesmo papel.
  const resultado = [];

  for (const item of mensagens) {
    const anterior = resultado[resultado.length - 1];

    if (anterior && anterior.role === item.role) {
      anterior.parts[0].text += "\n" + item.parts[0].text;
    } else {
      resultado.push(item);
    }
  }

  return resultado;
}

// ==========================================
// INTEGRAÇÃO COM GEMINI
// ==========================================

async function responderGemini(mensagem, historico) {
  const ai = await obterGemini();

  if (!ai) return null;

  const contents = prepararHistorico(historico, mensagem);

  const resposta = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents,
    config: {
      systemInstruction:
        "Você é o JARVIS, um assistente virtual em português brasileiro. " +
        "Seja educado, claro, útil e objetivo. " +
        "Explique assuntos técnicos de forma didática. " +
        "Não invente informações quando não souber a resposta. " +
        "Considere o contexto da conversa. " +
        "Em assuntos de segurança elétrica, priorize orientações seguras e responsáveis.",
      temperature: 0.7,
      maxOutputTokens: 800
    }
  });

  const texto = resposta.text;

  if (!texto || !texto.trim()) {
    throw new Error("O Gemini não retornou texto.");
  }

  return texto.trim();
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
