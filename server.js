
import express from "express";
import path from "path";

const app = express();
const root = process.cwd();

app.use(express.json({ limit: "32kb" }));

const publicFiles = [
  "index.html",
  "style.css",
  "app.js",
  "manifest.webmanifest",
  "sw.js"
];

app.get("/", (req, res) =>
  res.sendFile(path.join(root, "index.html"))
);

for (const file of publicFiles) {
  app.get(`/${file}`, (req, res) =>
    res.sendFile(path.join(root, file))
  );
}

function responder(mensagem) {
  const texto = String(mensagem || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  if (/^(oi|ola|e ai|bom dia|boa tarde|boa noite)/.test(texto)) {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  if (texto.includes("seu nome")) {
    return "Meu nome é JARVIS. Seu assistente virtual.";
  }

  if (texto.includes("quem e voce")) {
    return "Sou o JARVIS, um assistente virtual desenvolvido para auxiliar você.";
  }

  if (texto.includes("como voce esta")) {
    return "Todos os meus sistemas estão operacionais.";
  }

  if (texto.includes("o que voce faz") || texto.includes("ajuda")) {
    return "Posso conversar, responder comandos programados, falar por voz e ajudar em tarefas. Minhas capacidades estão em desenvolvimento.";
  }

  if (texto.includes("obrigado") || texto.includes("obrigada")) {
    return "Disponha! Estou à disposição.";
  }

  if (texto.includes("tchau") || texto.includes("ate mais")) {
    return "Até mais. Estarei pronto quando precisar.";
  }

  if (texto.includes("jarvis")) {
    return "Sim, estou aqui. Qual é o seu comando?";
  }

  return "Recebi sua mensagem. Ainda estou aprendendo novas respostas. Experimente dizer olá, pedir ajuda ou perguntar quem eu sou.";
}

app.post("/api/chat", (req, res) => {
  const history = req.body?.history;
  const ultimaMensagem = Array.isArray(history)
    ? history.filter(item => item.role === "user").at(-1)?.text
    : req.body?.message;

  if (!ultimaMensagem) {
    return res.status(400).json({
      error: "Mensagem não encontrada."
    });
  }

  res.json({
    reply: responder(ultimaMensagem)
  });
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`JARVIS iniciado na porta ${port}`);
});
