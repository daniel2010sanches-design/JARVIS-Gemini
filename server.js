
import express from "express";
import path from "path";

const app = express();
const root = process.cwd();

app.use(express.json({ limit: "32kb" }));

// ==========================================
// ARQUIVOS DO JARVIS
// ==========================================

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

// ==========================================
// NORMALIZAÇÃO DA LINGUAGEM
// ==========================================

function normalizar(mensagem) {
  return String(mensagem || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?!.,;:]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bvc\b/g, "voce")
    .replace(/\bvcs\b/g, "voces")
    .replace(/\bce\b/g, "voce")
    .replace(/\btu\b/g, "voce")
    .replace(/\bteu\b/g, "seu")
    .replace(/\btua\b/g, "sua")
    .replace(/\boq\b/g, "o que")
    .replace(/\bq\b/g, "que")
    .replace(/\bpq\b/g, "porque")
    .replace(/\bpqrs\b/g, "por que")
    .replace(/\btbm\b/g, "tambem")
    .replace(/\btmb\b/g, "tambem")
    .replace(/\bblz\b/g, "beleza")
    .replace(/\bvlw\b/g, "valeu")
    .replace(/\bpfv\b/g, "por favor")
    .replace(/\bpls\b/g, "por favor")
    .replace(/\bmsg\b/g, "mensagem")
    .replace(/\bcmg\b/g, "comigo")
    .replace(/\bctg\b/g, "contigo")
    .replace(/\bnd\b/g, "nada")
    .replace(/\bnaum\b/g, "nao")
    .replace(/\bnum\b/g, "nao")
    .replace(/\bta\b/g, "esta")
    .replace(/\btah\b/g, "esta")
    .trim();
}

// ==========================================
// SISTEMA DE RESPOSTAS
// ==========================================

function responder(mensagem) {
  const texto = normalizar(mensagem);

  if (!texto) {
    return "Não recebi nenhuma mensagem. Pode repetir?";
  }

  // Saudações
  if (
    /^(oi|ola|e ai|fala|salve|bom dia|boa tarde|boa noite)\b/.test(texto)
  ) {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  // Identidade
  if (
    texto.includes("quem e voce") ||
    texto.includes("quem e o jarvis") ||
    texto.includes("seu nome")
  ) {
    return "Sou o JARVIS, seu assistente virtual. Estou em desenvolvimento e preparado para ajudar com comandos, conversas e tarefas.";
  }

  // Estado
  if (
    texto.includes("como voce esta") ||
    texto.includes("tudo bem") ||
    texto.includes("como vai")
  ) {
    return "Todos os meus sistemas estão operacionais. E você, como posso ajudar?";
  }

  // Capacidades
  if (
    texto.includes("o que voce faz") ||
    texto.includes("o que voce consegue fazer") ||
    texto.includes("qual sua funcao") ||
    texto.includes("quais suas funcoes") ||
    texto.includes("como voce pode me ajudar") ||
    texto === "ajuda" ||
    texto.includes("suas capacidades")
  ) {
    return "Posso conversar por texto, responder perguntas programadas, reconhecer alguns comandos informais, falar por voz, informar data e hora e utilizar a memória local do navegador. Ainda estou evoluindo e não possuo raciocínio generativo como uma IA conectada.";
  }

  // Perguntas sobre memória
  if (
    texto.includes("voce tem memoria") ||
    texto.includes("voce lembra de mim") ||
    texto.includes("tem memoria")
  ) {
    return "Tenho um sistema de memória local no navegador. Você pode pedir para guardar informações e depois consultar o que foi armazenado.";
  }

  // Perguntas sobre linguagem
  if (
    texto.includes("entende giria") ||
    texto.includes("entende abreviacao") ||
    texto.includes("entende linguagem informal")
  ) {
    return "Consigo reconhecer algumas abreviações e expressões informais, como vc, oq, pq, tbm e blz. Meu vocabulário ainda está em desenvolvimento.";
  }

  // Agradecimentos
  if (
    texto.includes("obrigado") ||
    texto.includes("obrigada") ||
    texto.includes("valeu")
  ) {
    return "Disponha! Estou sempre pronto para ajudar.";
  }

  // Despedidas
  if (
    texto.includes("tchau") ||
    texto.includes("ate mais") ||
    texto.includes("falou")
  ) {
    return "Até mais! Estarei pronto quando precisar.";
  }

  // Comandos com o nome JARVIS
  if (
    texto === "jarvis" ||
    texto === "ei jarvis" ||
    texto === "ola jarvis"
  ) {
    return "Sim, estou aqui. Qual é o seu comando?";
  }

  // Resposta padrão
  return "Entendi sua mensagem, mas ainda não tenho uma resposta programada para esse assunto. Tente reformular ou me dê mais contexto.";
}

// ==========================================
// API DE CONVERSAÇÃO
// ==========================================

app.post("/api/chat", (req, res) => {
  const history = req.body?.history;

  const ultimaMensagem = Array.isArray(history)
    ? history.filter(item =>
        item && item.role === "user" && typeof item.text === "string"
      ).at(-1)?.text
    : req.body?.message;

  if (
    typeof ultimaMensagem !== "string" ||
    !ultimaMensagem.trim()
  ) {
    return res.status(400).json({
      error: "Mensagem não encontrada."
    });
  }

  const reply = responder(ultimaMensagem);

  res.json({ reply });
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`JARVIS operacional na porta ${port}`);
});
