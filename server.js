
"use strict";

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));

// Arquivos da aplicação
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Estado do servidor
app.get("/api/status", (req, res) => {
  res.json({
    nome: "JARVIS",
    versao: "7.0",
    status: "operacional",
    horario: new Date().toISOString()
  });
});

// Normalização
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

// Base de conhecimentos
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

// Identifica o assunto
function identificarAssunto(texto) {
  for (const item of conhecimentos) {
    if (item.palavras.some(p => texto.includes(p))) {
      return item;
    }
  }

  return null;
}

// Recupera o contexto anterior
function recuperarContexto(historico) {
  if (!Array.isArray(historico)) return null;

  for (let i = historico.length - 1; i >= 0; i--) {
    const item = historico[i] || {};
    const papel = item.role || item.sender || "";

    if (papel === "user") {
      const texto = normalizar(item.content || item.text || "");
      const assunto = identificarAssunto(texto);

      if (assunto) return assunto;
    }
  }

  return null;
}

// Respostas contextuais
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

  return assunto.funcionamento + "\n\nCaracterísticas: " +
    assunto.caracteristicas;
}

// Respostas principais
function responder(mensagem, historico) {
  const texto = normalizar(mensagem);

  if (!texto) {
    return "Não recebi uma mensagem. Como posso ajudar?";
  }

  if (
    texto.includes("quem e voce") ||
    texto.includes("qual sua identidade") ||
    texto.includes("se apresente")
  ) {
    return "Sou o JARVIS 7.0, seu assistente virtual pessoal. Posso conversar, reconhecer assuntos, auxiliar nos estudos e executar comandos disponíveis no aplicativo.";
  }

  if (
    texto.includes("o que voce faz") ||
    texto.includes("suas capacidades") ||
    texto.includes("quais suas funcoes")
  ) {
    return "Posso responder perguntas programadas, reconhecer assuntos técnicos, recuperar contexto da conversa e auxiliar em estudos de eletroeletrônica, física e matemática.";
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

  const tecnica = respostaTecnica(texto, historico);

  if (tecnica) return tecnica;

  return "Entendi sua mensagem. Ainda não tenho uma resposta específica para esse assunto. Pode explicar de outra maneira?";
}

// API de conversa
app.post("/api/chat", (req, res) => {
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

    const reply = responder(mensagem, historico);

    return res.json({
      status: "success",
      reply,
      resposta: reply,
      versao: "7.0"
    });

  } catch (erro) {
    console.error("Erro na conversa:", erro);

    return res.status(500).json({
      status: "error",
      error: "Erro interno ao processar a mensagem."
    });
  }
});

// Tratamento de rotas inexistentes
app.use((req, res) => {
  res.status(404).json({
    error: "Rota não encontrada."
  });
});

// Inicialização
app.listen(PORT, "0.0.0.0", () => {
  console.log("================================");
  console.log("JARVIS 7.0 INICIADO");
  console.log("Servidor operacional");
  console.log("Porta: " + PORT);
  console.log("================================");
});
