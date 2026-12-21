
"use strict";

// ==========================================
// JARVIS 9.0 - NÚCLEO PRINCIPAL
// ==========================================

const $ = id => document.getElementById(id);

const form = $("chatForm");
const input = $("prompt");
const messages = $("messages");

const MEMORY_KEY = "jarvis_memoria_v2";
const HISTORY_KEY = "jarvis_historico_v4";
const COMMANDS_KEY = "jarvis_comandos_v5";
console.log("JARVIS: elementos encontrados", {
  form: !!form,
  input: !!input,
  messages: !!messages
});
setTimeout(() => {
  alert(
    "Formulário: " + !!form +
    "\nCampo: " + !!input +
    "\nMensagens: " + !!messages
  );
}, 2000);
let history = [];
let deferredInstall = null;
let recognition = null;
let listening = false;

// ==========================================
// NORMALIZAÇÃO
// ==========================================

function normalize(text = "") {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bvc\b/g, "voce")
    .replace(/\bvcs\b/g, "voces")
    .replace(/\boq\b/g, "o que")
    .replace(/\bpq\b/g, "porque")
    .replace(/\btbm\b/g, "tambem")
    .replace(/\bpfv\b/g, "por favor")
    .replace(/\bblz\b/g, "beleza")
    .trim();
}

// ==========================================
// MEMÓRIA PERSONALIZADA
// ==========================================

function loadMemory() {
  try {
    const data = JSON.parse(
      localStorage.getItem(MEMORY_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveMemory(memory) {
  try {
    localStorage.setItem(
      MEMORY_KEY,
      JSON.stringify(memory)
    );

    updateDashboard();
    return true;
  } catch {
    return false;
  }
}

// ==========================================
// COMANDOS PERSONALIZADOS
// ==========================================

function loadCustomCommands() {
  try {
    const data = JSON.parse(
      localStorage.getItem(COMMANDS_KEY) || "[]"
    );

    if (!Array.isArray(data)) return [];

    return data.filter(item =>
      item &&
      typeof item.trigger === "string" &&
      typeof item.reply === "string"
    );
  } catch {
    return [];
  }
}

function saveCustomCommands(commands) {
  try {
    localStorage.setItem(
      COMMANDS_KEY,
      JSON.stringify(commands)
    );

    updateCommandCenter();
    return true;
  } catch (error) {
    console.error("Erro ao salvar comandos:", error);
    return false;
  }
}

// ==========================================
// CENTRAL DE COMANDOS - INTERFACE
// ==========================================

function updateCommandCenter() {
  const list = $("commandList");
  const count = $("commandCount");

  if (!list || !count) return;

  const commands = loadCustomCommands();

  count.textContent =
    commands.length === 1
      ? "1 comando cadastrado"
      : `${commands.length} comandos cadastrados`;

  list.replaceChildren();

  if (!commands.length) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "Nenhum comando cadastrado ainda.";
    list.append(empty);
    return;
  }

  commands.forEach(command => {
    const item = document.createElement("article");
    item.className = "command-item";

    const trigger = document.createElement("strong");
    trigger.textContent = `Quando eu disser: "${command.trigger}"`;

    const reply = document.createElement("p");
    reply.textContent = `Resposta: ${command.reply}`;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "command-delete";
    remove.textContent = "Excluir comando";
    remove.setAttribute(
      "aria-label",
      `Excluir comando ${command.trigger}`
    );

    remove.addEventListener("click", () => {
      deleteCustomCommand(command.trigger);
    });

    item.append(trigger, reply, remove);
    list.append(item);
  });
}

// ==========================================
// CADASTRAR COMANDO PELA INTERFACE
// ==========================================

const commandForm = $("commandForm");

if (commandForm) {
  commandForm.addEventListener("submit", event => {
    event.preventDefault();

    const triggerInput = $("commandTrigger");
    const responseInput = $("commandResponse");

    const trigger = triggerInput.value.trim();
    const reply = responseInput.value.trim();

    if (!trigger || !reply) {
      alert("Preencha o comando e a resposta.");
      return;
    }

    const commands = loadCustomCommands();

    const existingIndex = commands.findIndex(item =>
      normalize(item.trigger) === normalize(trigger)
    );

    const newCommand = { trigger, reply };

    if (existingIndex >= 0) {
      commands[existingIndex] = newCommand;
    } else {
      commands.push(newCommand);
    }

    if (!saveCustomCommands(commands)) {
      alert("Não foi possível salvar o comando.");
      return;
    }

    commandForm.reset();

    updateCommandCenter();

    setStatus("Novo comando cadastrado");

    alert(
      existingIndex >= 0
        ? "Comando atualizado com sucesso!"
        : "Novo comando cadastrado com sucesso!"
    );
  });
}

// ==========================================
// EXCLUIR COMANDO
// ==========================================

function deleteCustomCommand(trigger) {
  const confirmed = window.confirm(
    `Deseja excluir o comando "${trigger}"?`
  );

  if (!confirmed) return;

  const commands = loadCustomCommands();

  const filtered = commands.filter(item =>
    normalize(item.trigger) !== normalize(trigger)
  );

  if (filtered.length === commands.length) {
    alert("Comando não encontrado.");
    return;
  }

  if (!saveCustomCommands(filtered)) {
    alert("Não foi possível excluir o comando.");
    return;
  }

  updateCommandCenter();
  setStatus("Comando removido");

  alert("Comando excluído com sucesso.");
}

// ==========================================
// APRENDER E EXECUTAR COMANDOS POR TEXTO
// ==========================================

function customCommand(message) {
  const original = message.trim();

  const match = original.match(
    /quando eu disser\s+["“']?(.+?)["”']?\s*,?\s*responda\s+["“']?(.+?)["”']?$/i
  );

  if (match) {
    const trigger = match[1]
      .trim()
      .replace(/["“”']/g, "");

    const reply = match[2]
      .trim()
      .replace(/["“”']/g, "");

    if (!trigger || !reply) {
      return "Preciso de um comando e uma resposta para aprender.";
    }

    const commands = loadCustomCommands();

    const index = commands.findIndex(item =>
      normalize(item.trigger) === normalize(trigger)
    );

    const newCommand = { trigger, reply };

    if (index >= 0) {
      commands[index] = newCommand;
    } else {
      commands.push(newCommand);
    }

    if (!saveCustomCommands(commands)) {
      return "Não consegui salvar esse comando.";
    }

    return `Comando aprendido! Quando você disser "${trigger}", responderei: "${reply}"`;
  }

  const text = normalize(original);

  if (
    text === "listar comandos" ||
    text === "quais comandos voce aprendeu"
  ) {
    const commands = loadCustomCommands();

    if (!commands.length) {
      return "Ainda não aprendi comandos personalizados.";
    }

    return "Comandos aprendidos:\n" +
      commands.map((item, index) =>
        `${index + 1}. ${item.trigger} → ${item.reply}`
      ).join("\n");
  }

  const removeMatch = original.match(
    /(?:apague|remova|esqueca)\s+comando\s+(.+)/i
  );

  if (removeMatch) {
    const target = normalize(removeMatch[1]);

    const commands = loadCustomCommands();

    const filtered = commands.filter(item =>
      normalize(item.trigger) !== target
    );

    if (filtered.length === commands.length) {
      return "Não encontrei esse comando.";
    }

    if (!saveCustomCommands(filtered)) {
      return "Não consegui remover esse comando.";
    }

    return "Comando personalizado removido.";
  }

  const found = loadCustomCommands().find(item =>
    normalize(item.trigger) === text
  );

  if (found) {
    return found.reply;
  }

  return null;
}

// ==========================================
// HISTÓRICO DE CONVERSAS
// ==========================================

function saveHistory() {
  try {
    history = history.slice(-200);

    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(history)
    );

    return true;
  } catch (error) {
    console.error("Erro ao salvar histórico:", error);
    return false;
  }
}

function loadHistory() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (!Array.isArray(saved)) return [];

    return saved
      .filter(item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.text === "string"
      )
      .slice(-200);

  } catch {
    return [];
  }
}

// ==========================================
// INTERFACE DE MENSAGENS
// ==========================================

function addMessage(text, who) {
  const item = document.createElement("article");
  item.className = `msg ${who}`;

  const label = document.createElement("span");
  label.className = "who";
  label.textContent = who === "user" ? "VOCÊ" : "JARVIS";

  const body = document.createElement("p");
  body.textContent = String(text);

  item.append(label, body);
  messages.append(item);

  messages.scrollTop = messages.scrollHeight;

  return body;
}

function restoreHistory() {
  history = loadHistory();

  history.forEach(item => {
    addMessage(
      item.text,
      item.role === "user" ? "user" : "jarvis"
    );
  });

  if (history.length) {
    setStatus("Histórico recuperado");
  } else {
    setStatus("JARVIS operacional");
  }

  updateDashboard();
}

// ==========================================
// INDICADORES DO SISTEMA
// ==========================================

function setStatus(message) {
  const element = $("status");

  if (element) {
    element.textContent = message;
  }
}

function updateClock() {
  const clock = $("clock");

  if (!clock) return;

  const now = new Date();

  clock.textContent =
    now.toLocaleDateString("pt-BR") +
    " • " +
    now.toLocaleTimeString("pt-BR");
}

async function checkServer() {
  const connection = $("connectionState");
  const system = $("systemState");

  if (!connection || !system) return;

  if (!navigator.onLine) {
    connection.textContent = "Sem internet";
    system.textContent = "Offline";
    return;
  }

  try {
    const response = await fetch("/api/status", {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Servidor indisponível");
    }

    const data = await response.json();

    connection.textContent = "Conectado";

    system.textContent =
      data.status === "operacional"
        ? "Operacional"
        : "Verificar";

  } catch (error) {
    connection.textContent = "Indisponível";
    system.textContent = "Verificar";
  }
}

function updateDashboard() {
  const memoryState = $("memoryState");
  const voiceState = $("voiceState");

  if (memoryState) {
    memoryState.textContent =
      `${loadMemory().length} registros`;
  }

  if (voiceState) {
    voiceState.textContent =
      recognition ? "Disponível" : "Não disponível";
  }

  updateCommandCenter();
}

// ==========================================
// MEMÓRIA: COMANDOS LOCAIS
// ==========================================

function localCommand(message) {
  const original = message.trim();
  const text = normalize(original);

  const learnedReply = customCommand(original);

  if (learnedReply !== null) {
    return learnedReply;
  }

  let memory = loadMemory();

  const rememberMatch = original.match(
    /(?:lembre(?:-se)?(?:\s+de)?|guarde|memorize)\s+(?:que\s+)?(.+)/i
  );

  if (rememberMatch) {
    const fact = rememberMatch[1]
      .trim()
      .replace(/[.!?]+$/, "");

    if (!fact) {
      return "Qual informação deseja que eu lembre?";
    }

    memory.push(fact);

    if (saveMemory(memory)) {
      return `Informação armazenada: ${fact}`;
    }

    return "Não consegui salvar essa informação.";
  }

  if (
    text.includes("o que voce lembra") ||
    text.includes("o que voce sabe sobre mim") ||
    text === "minha memoria" ||
    text === "listar memoria"
  ) {
    if (!memory.length) {
      return "Minha memória ainda está vazia.";
    }

    return "Informações armazenadas:\n" +
      memory.map((item, index) =>
        `${index + 1}. ${item}`
      ).join("\n");
  }

  if (
    text === "esqueca tudo" ||
    text === "apague toda a memoria" ||
    text === "limpe minha memoria"
  ) {
    saveMemory([]);
    return "Minha memória pessoal foi apagada.";
  }

  const forgetMatch = original.match(
    /(?:esqueca|apague|remova)\s+(.+)/i
  );

  if (forgetMatch) {
    const target = normalize(forgetMatch[1]);

    const filtered = memory.filter(item =>
      !normalize(item).includes(target)
    );

    if (filtered.length === memory.length) {
      return "Não encontrei essa informação na memória.";
    }

    saveMemory(filtered);
    return "Informação removida da memória.";
  }

  if (
    text.includes("que dia e hoje") ||
    text === "data de hoje"
  ) {
    return "Hoje é " +
      new Date().toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      }) + ".";
  }

  if (
    text.includes("que horas sao") ||
    text === "horas" ||
    text === "horario atual"
  ) {
    return "Agora são " +
      new Date().toLocaleTimeString("pt-BR") + ".";
  }

  if (
    text.includes("quem e voce") ||
    text.includes("qual sua identidade")
  ) {
    return "Sou o JARVIS 9.0, seu assistente virtual pessoal. Estou pronto para ajudar.";
  }

  if (
    text.includes("o que voce consegue fazer") ||
    text.includes("o que voce faz") ||
    text === "ajuda"
  ) {
    return "Posso conversar, cadastrar e executar comandos personalizados, utilizar memória local, recuperar seu histórico, falar por voz e ajudar com assuntos técnicos.";
  }

  if (
    text === "ola" ||
    text === "ola jarvis" ||
    text === "oi" ||
    text === "oi jarvis"
  ) {
    return "Olá! Todos os sistemas estão prontos.";
  }

  if (text.includes("bom dia")) {
    return "Bom dia! Todos os sistemas estão operacionais.";
  }

  if (text.includes("boa tarde")) {
    return "Boa tarde! Estou pronto para ajudar.";
  }

  if (text.includes("boa noite")) {
    return "Boa noite! Estou à disposição.";
  }

  if (
    text.includes("obrigado") ||
    text.includes("obrigada") ||
    text === "valeu"
  ) {
    return "Disponha! Estou pronto para ajudar.";
  }

  return null;
}

// ==========================================
// VOZ DO JARVIS
// ==========================================

function speak(text) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance =
    new SpeechSynthesisUtterance(text);

  utterance.lang = "pt-BR";
  utterance.rate = 1;
  utterance.pitch = 0.85;

  const voices = window.speechSynthesis.getVoices();

  const voice = voices.find(item =>
    item.lang.toLowerCase().startsWith("pt-br")
  );

  if (voice) {
    utterance.voice = voice;
  }

  window.speechSynthesis.speak(utterance);
}

// ==========================================
// LIMPAR HISTÓRICO
// ==========================================

function clearHistory() {
  const confirmed = window.confirm(
    "Deseja apagar todo o histórico? A memória e os comandos personalizados serão preservados."
  );

  if (!confirmed) return;

  history = [];

  localStorage.removeItem(HISTORY_KEY);
  messages.innerHTML = "";

  addMessage(
    "Histórico apagado. Minha memória e meus comandos continuam preservados.",
    "jarvis"
  );

  setStatus("JARVIS operacional");
}

// ==========================================
// PROCESSAMENTO DE MENSAGENS
// ==========================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  const message = input.value.trim();

  if (!message) return;

  input.value = "";

  const text = normalize(message);

  if (
    text === "limpar historico" ||
    text === "apagar historico" ||
    text === "apague minhas conversas"
  ) {
    addMessage(message, "user");
    clearHistory();
    return;
  }

  addMessage(message, "user");

  history.push({
    role: "user",
    text: message
  });

  saveHistory();

  setStatus("Processando comando...");

  const replyNode = addMessage(
    "Processando sua solicitação...",
    "jarvis"
  );

  try {
    let reply = localCommand(message);

    if (reply === null) {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          history: history.slice(-12)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Falha na comunicação com o servidor."
        );
      }

      reply = data.reply || data.resposta;

      if (!reply) {
        throw new Error("O servidor não retornou uma resposta.");
      }
    }

    replyNode.textContent = reply;

    history.push({
      role: "assistant",
      text: reply
    });

    saveHistory();
    speak(reply);

    setStatus("JARVIS operacional");

  } catch (error) {
    console.error("Erro:", error);

    replyNode.textContent =
      "Não consegui processar sua solicitação. Verifique sua conexão e tente novamente.";

    history.push({
      role: "assistant",
      text: replyNode.textContent
    });

    saveHistory();

    setStatus("Verifique a conexão");
  }

  updateDashboard();
});

// ==========================================
// RECONHECIMENTO DE VOZ
// ==========================================

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();

  recognition.lang = "pt-BR";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    listening = true;
    setStatus("Estou ouvindo...");
  };

  recognition.onresult = event => {
    const transcript =
      event.results[0][0].transcript;

    input.value = transcript;
    input.focus();
  };

  recognition.onerror = event => {
    console.error("Erro de voz:", event.error);
    setStatus("Erro no reconhecimento de voz");
  };

  recognition.onend = () => {
    listening = false;
    setStatus("JARVIS operacional");
  };

  $("mic").addEventListener("click", () => {
    if (listening) return;

    try {
      recognition.start();
    } catch (error) {
      console.error(error);
    }
  });

} else {
  $("mic").addEventListener("click", () => {
    alert("Reconhecimento de voz não disponível neste navegador.");
  });
}

// ==========================================
// INSTALAÇÃO PWA
// ==========================================

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();

  deferredInstall = event;
  $("install").classList.remove("hidden");
});

$("install").addEventListener("click", async () => {
  if (!deferredInstall) return;

  deferredInstall.prompt();

  await deferredInstall.userChoice;

  deferredInstall = null;
  $("install").classList.add("hidden");
});

// ==========================================
// CONEXÃO COM A INTERNET
// ==========================================

window.addEventListener("online", () => {
  setStatus("Conexão restabelecida");
  checkServer();
});

window.addEventListener("offline", () => {
  setStatus("Sem conexão com a internet");

  const connection = $("connectionState");
  const system = $("systemState");

  if (connection) connection.textContent = "Offline";
  if (system) system.textContent = "Offline";
});

// ==========================================
// SERVICE WORKER
// ==========================================

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch(error => {
        console.error("Err // Capacidades
  if (
    text.includes("o que voce consegue fazer") ||
    text.includes("o que voce faz") ||
    text === "ajuda"
  ) {
    return "Posso conversar, reconhecer comandos personalizados, utilizar memória local, recuperar seu histórico, falar por voz e ajudar com assuntos técnicos.";
  }

  // Saudações
  if (
    text === "ola" ||
    text === "ola jarvis" ||
    text === "oi" ||
    text === "oi jarvis"
  ) {
    return "Olá! Todos os sistemas estão prontos.";
  }

  if (text.includes("bom dia")) {
    return "Bom dia! Todos os sistemas estão operacionais.";
  }

  if (text.includes("boa tarde")) {
    return "Boa tarde! Estou pronto para ajudar.";
  }

  if (text.includes("boa noite")) {
    return "Boa noite! Estou à disposição.";
  }

  if (
    text.includes("obrigado") ||
    text.includes("obrigada") ||
    text === "valeu"
  ) {
    return "Disponha! Estou pronto para ajudar.";
  }

  return null;
}

// ==========================================
// VOZ DO JARVIS
// ==========================================

function speak(text) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance =
    new SpeechSynthesisUtterance(text);

  utterance.lang = "pt-BR";
  utterance.rate = 1;
  utterance.pitch = 0.85;

  const voices = window.speechSynthesis.getVoices();

  const voice = voices.find(item =>
    item.lang.toLowerCase().startsWith("pt-br")
  );

  if (voice) {
    utterance.voice = voice;
  }

  window.speechSynthesis.speak(utterance);
}

// ==========================================
// LIMPAR HISTÓRICO
// ==========================================

function clearHistory() {
  const confirmed = window.confirm(
    "Deseja apagar todo o histórico? A memória e os comandos personalizados serão preservados."
  );

  if (!confirmed) return;

  history = [];

  localStorage.removeItem(HISTORY_KEY);

  messages.innerHTML = "";

  addMessage(
    "Histórico apagado. Minha memória e meus comandos continuam preservados.",
    "jarvis"
  );

  setStatus("JARVIS operacional");
}

// ==========================================
// PROCESSAMENTO DE MENSAGENS
// ==========================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  const message = input.value.trim();

  if (!message) return;

  input.value = "";

  const text = normalize(message);

  // Limpar histórico
  if (
    text === "limpar historico" ||
    text === "apagar historico" ||
    text === "apague minhas conversas"
  ) {
    addMessage(message, "user");
    clearHistory();
    return;
  }

  addMessage(message, "user");

  history.push({
    role: "user",
    text: message
  });

  saveHistory();

  setStatus("Processando comando...");

  const replyNode = addMessage(
    "Processando sua solicitação...",
    "jarvis"
  );

  try {
    let reply = localCommand(message);

    // Consultar servidor
    if (reply === null) {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          history: history.slice(-12)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Falha na comunicação com o servidor."
        );
      }

      reply = data.reply || data.resposta;

      if (!reply) {
        throw new Error("O servidor não retornou uma resposta.");
      }
    }

    replyNode.textContent = reply;

    history.push({
      role: "assistant",
      text: reply
    });

    saveHistory();

    speak(reply);

    setStatus("JARVIS operacional");

  } catch (error) {
    console.error("Erro:", error);

    replyNode.textContent =
      "Não consegui processar sua solicitação. Verifique sua conexão e tente novamente.";

    history.push({
      role: "assistant",
      text: replyNode.textContent
    });

    saveHistory();

    setStatus("Verifique a conexão");
  }

  updateDashboard();
});

// ==========================================
// RECONHECIMENTO DE VOZ
// ==========================================

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();

  recognition.lang = "pt-BR";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    listening = true;
    setStatus("Estou ouvindo...");
  };

  recognition.onresult = event => {
    const transcript =
      event.results[0][0].transcript;

    input.value = transcript;
    input.focus();
  };

  recognition.onerror = event => {
    console.error("Erro de voz:", event.error);
    setStatus("Erro no reconhecimento de voz");
  };

  recognition.onend = () => {
    listening = false;
    setStatus("JARVIS operacional");
  };

  $("mic").addEventListener("click", () => {
    if (listening) return;

    try {
      recognition.start();
    } catch (error) {
      console.error(error);
    }
  });

} else {
  $("mic").addEventListener("click", () => {
    alert("Reconhecimento de voz não disponível neste navegador.");
  });
}

// ==========================================
// INSTALAÇÃO PWA
// ==========================================

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();

  deferredInstall = event;

  $("install").classList.remove("hidden");
});

$("install").addEventListener("click", async () => {
  if (!deferredInstall) return;

  deferredInstall.prompt();

  await deferredInstall.userChoice;

  deferredInstall = null;

  $("install").classList.add("hidden");
});

// ==========================================
// CONEXÃO COM A INTERNET
// ==========================================

window.addEventListener("online", () => {
  setStatus("Conexão restabelecida");
  checkServer();
});

window.addEventListener("offline", () => {
  setStatus("Sem conexão com a internet");

  const connection = $("connectionState");
  const system = $("systemState");

  if (connection) connection.textContent = "Offline";
  if (system) system.textContent = "Offline";
});

// ==========================================
// SERVICE WORKER
// ==========================================

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch(error => {
        console.error("Erro no Service Worker:", error);
      });
  });
}

// ==========================================
// INICIALIZAÇÃO DO JARVIS 8.0
// ==========================================

function initializeJarvis() {
  restoreHistory();

  updateClock();
  updateDashboard();

  checkServer();

  // Atualizar relógio
  setInterval(updateClock, 1000);

  // Verificar servidor periodicamente
  setInterval(checkServer, 60000);

  console.log("JARVIS 8.0 inicializado.");
}

initializeJarvis();
