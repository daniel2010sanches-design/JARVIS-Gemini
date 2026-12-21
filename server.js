
import express from "express";
import path from "path";

const app = express();
const root = process.cwd();

app.use(express.json({ limit: "32kb" }));

// ARQUIVOS
const publicFiles = [
  "index.html",
  "style.css",
  "app.js",
  "manifest.webmanifest",
  "sw.js"
];

app.get("/", (req, res) => {
  res.sendFile(path.join(root, "index.html"));
});

for (const file of publicFiles) {
  app.get(`/${file}`, (req, res) => {
    res.sendFile(path.join(root, file));
  });
}

// NORMALIZAÇÃO
function normalizar(mensagem) {
  return String(mensagem || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?!.,;:]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bvc\b/g, "voce")
    .replace(/\bvcs\b/g, "voces")
    .replace(/\boq\b/g, "o que")
    .replace(/\bpq\b/g, "porque")
    .replace(/\btbm\b/g, "tambem")
    .replace(/\bblz\b/g, "beleza")
    .trim();
}

// IDENTIFICAÇÃO DE ASSUNTOS
function identificarAssunto(texto) {
  if (/motor(es)? trifasico/.test(texto)) {
    return "motor_trifasico";
  }

  if (/motor(es)? eletrico/.test(texto)) {
    return "motores";
  }

  if (/inversor(es)? de frequencia/.test(texto)) {
    return "inversor";
  }

  if (/soft ?starter/.test(texto)) {
    return "soft_starter";
  }

  if (/\bclp\b|controlador logico programavel/.test(texto)) {
    return "clp";
  }

  if (/calorimetria|trocas de calor|calor especifico/.test(texto)) {
    return "calorimetria";
  }

  if (/termodinamica|primeira lei da termodinamica/.test(texto)) {
    return "termodinamica";
  }

  return null;
}

// RESPOSTAS CONTEXTUAIS
function respostaContextual(mensagem, historico) {
  const texto = normalizar(mensagem);

  const mensagensAnteriores = historico
    .filter(item => item && item.role === "user")
    .slice(0, -1)
    .map(item => normalizar(item.text));

  const contextoAnterior = mensagensAnteriores.join(" ");

  let assunto = identificarAssunto(texto);

  // Recupera o assunto das mensagens anteriores
  if (!assunto) {
    assunto = identificarAssunto(contextoAnterior);
  }

  // "O trifásico" depois de falar sobre motores
  if (
    texto.includes("trifasico") &&
    contextoAnterior.includes("motor")
  ) {
    assunto = "motor_trifasico";
  }

  // Perguntas que dependem do contexto
  const perguntaFuncionamento =
    /como funciona|como ele funciona|como funciona isso/.test(texto);

  const perguntaCaracteristicas =
    /quais as caracteristicas|suas caracteristicas|caracteristicas/.test(texto);

  const perguntaTipos =
    /quais os tipos|quais sao os tipos|tipos existentes/.test(texto);

  const perguntaExplicacao =
    /me explica|explique melhor|fale mais|quero saber mais/.test(texto);

  if (!assunto) return null;

  if (assunto === "motores") {
    if (perguntaTipos) {
      return "Existem vários tipos de motores elétricos, como motores monofásicos, trifásicos, universais e motores com capacitor. Qual deles você quer estudar?";
    }

    if (perguntaFuncionamento || perguntaExplicacao) {
      return "Os motores elétricos transformam energia elétrica em energia mecânica por meio da interação de campos magnéticos. Podemos estudar os motores monofásicos ou trifásicos. Qual você prefere?";
    }

    return "Entendi! Estamos falando de motores elétricos. Qual tipo você gostaria de conhecer melhor?";
  }

  if (assunto === "motor_trifasico") {
    if (perguntaFuncionamento || perguntaExplicacao) {
      return "O motor trifásico funciona utilizando três correntes alternadas defasadas entre si, que produzem um campo magnético girante no estator. Esse campo induz correntes no rotor e gera torque, fazendo o motor girar.";
    }

    if (perguntaCaracteristicas) {
      return "O motor trifásico apresenta funcionamento eficiente, boa capacidade de partida e é muito utilizado em aplicações industriais. Suas características dependem do modelo e da aplicação.";
    }

    return "Entendi! Você está falando do motor trifásico. Podemos estudar seu funcionamento, suas partes, ligações e aplicações industriais.";
  }

  if (assunto === "inversor") {
    if (perguntaFuncionamento || perguntaExplicacao) {
      return "O inversor de frequência recebe energia elétrica, retifica a corrente alternada para corrente contínua e depois utiliza transistores e PWM para produzir uma saída alternada com frequência ajustável, permitindo controlar a velocidade do motor.";
    }

    return "Estamos falando de inversores de frequência. Podemos estudar funcionamento, retificação, barramento CC, PWM e parâmetros.";
  }

  if (assunto === "soft_starter") {
    return "A Soft Starter controla a tensão aplicada ao motor durante a partida e a parada, reduzindo os impactos elétricos e mecânicos. Você quer conhecer seu funcionamento ou suas características?";
  }

  if (assunto === "clp") {
    return "O CLP é um controlador lógico programável utilizado na automação industrial. Ele recebe sinais de sensores, executa um programa e controla dispositivos como motores e atuadores. Quer estudar programação ou ligações?";
  }

  if (assunto === "calorimetria") {
    return "Estamos estudando calorimetria. Ela analisa as trocas de calor entre corpos e envolve conceitos como calor específico, massa e variação de temperatura. Qual parte você quer revisar?";
  }

  if (assunto === "termodinamica") {
    return "A termodinâmica estuda as relações entre calor, trabalho e energia interna. Podemos continuar pela Primeira Lei da Termodinâmica.";
  }

  return null;
}

// RESPOSTAS GERAIS
function responder(mensagem, historico = []) {
  const texto = normalizar(mensagem);

  if (!texto) {
    return "Não recebi uma mensagem. Pode repetir?";
  }

  // Conversação contextual
  const contextual = respostaContextual(mensagem, historico);

  if (contextual) return contextual;

  if (/^(oi|ola|e ai|bom dia|boa tarde|boa noite)\b/.test(texto)) {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  if (
    texto.includes("quem e voce") ||
    texto.includes("quem e o jarvis") ||
    texto.includes("seu nome")
  ) {
    return "Sou o JARVIS, seu assistente virtual. Estou aqui para ajudar.";
  }

  if (
    texto.includes("o que voce faz") ||
    texto.includes("o que voce consegue fazer") ||
    texto.includes("qual sua funcao") ||
    texto === "ajuda"
  ) {
    return "Posso conversar, reconhecer alguns assuntos pelo contexto, responder comandos programados, falar por voz e utilizar sua memória local.";
  }

  if (texto.includes("como voce esta") || texto.includes("tudo bem")) {
    return "Todos os meus sistemas estão operacionais. Como posso ajudar?";
  }

  if (texto.includes("obrigado") || texto.includes("obrigada")) {
    return "Disponha! Estou sempre pronto para ajudar.";
  }

  if (texto.includes("tchau") || texto.includes("ate mais")) {
    return "Até mais! Estarei pronto quando precisar.";
  }

  // Continuação sem assunto identificado
  if (
    /^(e ele|e ela|e isso|como assim|por que|porque|e depois|qual deles|esse|essa|ele|ela|sim|nao)$/.test(texto)
  ) {
    return "Pode me dar um pouco mais de contexto? Quero ter certeza de que entendi a qual assunto você está se referindo.";
  }

  return "Entendi sua mensagem, mas ainda não tenho uma resposta programada para esse assunto. Pode me explicar um pouco mais?";
}

// API
app.post("/api/chat", (req, res) => {
  const history = Array.isArray(req.body?.history)
    ? req.body.history
    : [];

  const ultimaMensagem = history
    .filter(item =>
      item &&
      item.role === "user" &&
      typeof item.text === "string"
    )
    .at(-1)?.text || req.body?.message;

  if (
    typeof ultimaMensagem !== "string" ||
    !ultimaMensagem.trim()
  ) {
    return res.status(400).json({
      error: "Mensagem não encontrada."
    });
  }

  res.json({
    reply: responder(ultimaMensagem, history)
  });
});

// INICIALIZAÇÃO
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`JARVIS 3.0 iniciado na porta ${port}`);
});
