
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// ======================================
// CONFIGURAÇÕES
// ======================================

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/api/status", (req, res) => {
  res.json({
    nome: "JARVIS",
    versao: "6.0",
    status: "operacional",
    inteligencia: "sistema contextual baseado em regras"
  });
});

// ======================================
// NORMALIZAÇÃO DE TEXTO
// ======================================

function normalizar(texto = "") {
  return String(texto)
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

// ======================================
// IDENTIFICAÇÃO DE INTENÇÕES
// ======================================

const intencoes = [
  {
    nome: "identidade",
    palavras: [
      "quem e voce",
      "qual sua identidade",
      "se apresente",
      "seu nome",
      "quem voce e"
    ]
  },
  {
    nome: "capacidades",
    palavras: [
      "o que voce faz",
      "quais suas funcoes",
      "o que consegue fazer",
      "suas capacidades",
      "como voce pode ajudar"
    ]
  },
  {
    nome: "agradecimento",
    palavras: [
      "obrigado",
      "obrigada",
      "agradeco",
      "valeu"
    ]
  },
  {
    nome: "despedida",
    palavras: [
      "tchau",
      "ate mais",
      "ate logo",
      "encerrar conversa"
    ]
  },
  {
    nome: "estudos",
    palavras: [
      "modo estudos",
      "vamos estudar",
      "iniciar estudos",
      "ajuda nos estudos"
    ]
  }
];

function identificarIntencao(texto) {
  for (const intencao of intencoes) {
    if (
      intencao.palavras.some(palavra =>
        texto.includes(palavra)
      )
    ) {
      return intencao.nome;
    }
  }

  return "desconhecida";
}

// ======================================
// IDENTIFICAÇÃO DE ASSUNTOS
// ======================================

const assuntos = [
  {
    nome: "motor eletrico",
    palavras: ["motor eletrico", "motores eletricos"]
  },
  {
    nome: "motor trifasico",
    palavras: ["motor trifasico", "motores trifasicos"]
  },
  {
    nome: "inversor de frequencia",
    palavras: ["inversor de frequencia", "inversores de frequencia"]
  },
  {
    nome: "soft starter",
    palavras: ["soft starter", "soft starters"]
  },
  {
    nome: "clp",
    palavras: ["clp", "controlador logico programavel"]
  },
  {
    nome: "partida de motores",
    palavras: ["partida direta", "estrela triangulo", "partida de motores"]
  },
  {
    nome: "calorimetria",
    palavras: ["calorimetria", "calor especifico", "trocas de calor"]
  },
  {
    nome: "termodinamica",
    palavras: ["termodinamica", "energia interna", "primeira lei"]
  }
];

function identificarAssunto(texto) {
  for (const assunto of assuntos) {
    if (
      assunto.palavras.some(palavra =>
        texto.includes(palavra)
      )
    ) {
      return assunto.nome;
    }
  }

  return null;
}

// ======================================
// BASE DE CONHECIMENTO
// ======================================

const conhecimento = {
  "motor eletrico": {
    funcionamento:
      "Um motor elétrico transforma energia elétrica em energia mecânica por meio da interação de campos magnéticos.",

    caracteristicas:
      "Os motores elétricos podem ser classificados conforme alimentação, construção, princípio de funcionamento e aplicação."
  },

  "motor trifasico": {
    funcionamento:
      "O motor trifásico utiliza três fases de corrente alternada para produzir um campo magnético girante que movimenta o rotor.",

    caracteristicas:
      "É muito utilizado na indústria por sua robustez, eficiência e capacidade de operar com cargas elevadas."
  },

  "inversor de frequencia": {
    funcionamento:
      "O inversor de frequência controla a velocidade de motores elétricos, variando a frequência e a tensão fornecidas ao motor.",

    caracteristicas:
      "Seus principais estágios são retificação, barramento de corrente contínua e inversão por PWM."
  },

  "soft starter": {
    funcionamento:
      "A soft starter realiza a partida e a parada suave de motores elétricos, controlando a tensão aplicada durante esses processos.",

    caracteristicas:
      "Ajuda a reduzir a corrente de partida e os impactos mecânicos durante a aceleração e desaceleração."
  },

  "clp": {
    funcionamento:
      "O CLP é um controlador eletrônico industrial que recebe sinais de entrada, executa um programa e controla suas saídas.",

    caracteristicas:
      "Pode trabalhar com sensores, botoeiras, contatores, motores e outros dispositivos de automação."
  },

  "partida de motores": {
    funcionamento:
      "Os métodos de partida controlam como o motor recebe energia elétrica para iniciar seu funcionamento.",

    caracteristicas:
      "Entre os métodos mais conhecidos estão partida direta, reversão, estrela-triângulo e partida por soft starter."
  },

  "calorimetria": {
    funcionamento:
      "A calorimetria estuda as trocas de energia térmica entre corpos e sistemas.",

    caracteristicas:
      "O calor sensível pode ser calculado pela expressão Q = m · c · ΔT."
  },

  "termodinamica": {
    funcionamento:
      "A termodinâmica estuda as relações entre calor, trabalho, temperatura e energia interna.",

    caracteristicas:
      "A primeira lei da termodinâmica representa a conservação da energia em um sistema."
  }
};

// ======================================
// RESPOSTAS CONTEXTUAIS
// ======================================

function respostaContextual(mensagem, historico = []) {
  const texto = normalizar(mensagem);

  let assunto = identificarAssunto(texto);

  if (!assunto && Array.isArray(historico)) {
    for (let i = historico.length - 1; i >= 0; i--) {
      const item = historico[i];

      if (
        item &&
        (item.role === "user" || item.sender === "user")
      ) {
        assunto = identificarAssunto(
          normalizar(item.content || item.text || "")
        );

        if (assunto) break;
      }
    }
  }

  if (!assunto || !conhecimento[assunto]) {
    return null;
  }

  const base = conhecimento[assunto];

  if (texto.includes("funcionamento") || texto.includes("funciona")) {
    return base.funcionamento;
  }

  if (
    texto.includes("caracteristica") ||
    texto.includes("caracteristicas")
  ) {
    return base.caracteristicas;
  }

  return `${base.funcionamento}\n\nCaracterísticas: ${base.caracteristicas}`;
}

// ======================================
// MOTOR DE RESPOSTAS
// ======================================

function responder(mensagem, historico = []) {
  const texto = normalizar(mensagem);
  const intencao = identificarIntencao(texto);

  switch (intencao) {
    case "identidade":
      return "Sou o JARVIS 6.0, seu assistente virtual pessoal. Fui desenvolvido para auxiliar em conversas, estudos, organização e conhecimentos técnicos.";

    case "capacidades":
      return "Posso responder perguntas, reconhecer assuntos, manter contexto da conversa, auxiliar nos estudos e executar comandos personalizados salvos no seu dispositivo.";

    case "agradecimento":
      return "Disponha! Estou pronto para ajudar no que precisar.";

    case "despedida":
      return "Até mais! Estarei disponível quando você voltar.";

    case "estudos":
      return "Modo de estudos iniciado! Podemos trabalhar com eletroeletrônica, eletricidade, automação industrial, física e matemática.";

    default:
      break;
  }

  if (
    texto.includes("bom dia") ||
    texto.includes("boa tarde") ||
    texto.includes("boa noite")
  ) {
    const hora = new Date().getHours();

    if (hora < 12) return "Bom dia! Todos os sistemas estão operacionais.";
    if (hora < 18) return "Boa tarde! Estou pronto para ajudar.";
    return "Boa noite! Estou à disposição.";
  }

  const contextual = respostaContextual(mensagem, historico);

  if (contextual) {
    return contextual;
  }

  if (texto.includes("data de hoje") || texto === "que dia e hoje") {
    return `Hoje é ${new Date().toLocaleDateString("pt-BR")}.`;
  }

  if (texto.includes("que horas") || texto === "horario atual") {
    return `Agora são ${new Date().toLocaleTimeString("pt-BR")}.`;
  }

  return "Entendi sua mensagem. Ainda não tenho uma resposta específica para esse assunto, mas posso ajudar se você formular a pergunta de outra maneira.";
}

// ======================================
// API DE CONVERSAÇÃO
// ======================================

app.post("/api/chat", (req, res) => {
  try {
    const { message, historico, history } = req.body || {};

    const mensagens = Array.isArray(history)
      ? history
      : Array.isArray(historico)
        ? historico
        : [];

    let pergunta = message;

    if (!pergunta && mensagens.length) {
      const ultima = mensagens[mensagens.length - 1];

      pergunta = ultima.content || ultima.text || "";
    }

    if (!pergunta || typeof pergunta !== "string") {
      return res.status(400).json({
        error: "Envie uma mensagem válida."
      });
    }

    const reply = responder(pergunta, mensagens);

    return res.json({
      reply,
      resposta: reply,
      status: "success",
      versao: "6.0"
    });

  } catch (erro) {
    console.error("Erro no JARVIS:", erro);

    return res.status(500).json({
      error: "Ocorreu um erro interno ao processar sua mensagem."
    });
  }
});

// ======================================
// INICIALIZAÇÃO
// ======================================

app.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("       JARVIS 6.0");
  console.log("--------------------------------");
  console.log("Status: OPERACIONAL");
  console.log(`Porta: ${PORT}`);
  console.log("Sistema contextual iniciado.");
});
