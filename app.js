
const $ = (id) => document.getElementById(id);

const form = $("chatForm");
const input = $("prompt");
const messages = $("messages");

const MEMORY_KEY = "jarvis_memoria_v2";
const HISTORY_KEY = "jarvis_historico_v4";
const COMMANDS_KEY = "jarvis_comandos_v5";

function loadCustomCommands() {
  try {
    return JSON.parse(
      localStorage.getItem(COMMANDS_KEY) || "[]"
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
    return true;
  } catch {
    return false;
  }
}

function customCommand(message) {
  const original = message.trim();

  // Ensinar novo comando
  const match = original.match(
    /quando eu disser\s+["“']?(.+?)["”']?\s*,?\s*responda\s+["“']?(.+?)["”']?$/i
  );

  if (match) {
    const trigger = match[1].trim().replace(/["“”']/g, "");
    const reply = match[2].trim().replace(/["“”']/g, "");

    if (!trigger || !reply) {
      return "Preciso de um comando e de uma resposta para aprender.";
    }

    const commands = loadCustomCommands();

    const index = commands.findIndex(
      item => normalize(item.trigger) === normalize(trigger)
    );

    const newCommand = { trigger, reply };

    if (index >= 0) {
      commands[index] = newCommand;
    } else {
      commands.push(newCommand);
    }

    if (!saveCustomCommands(commands)) {
      return "Não consegui salvar o comando neste navegador.";
    }

    return `Comando aprendido! Quando você disser "${trigger}", responderei: "${reply}"`;
  }

  const text = normalize(original);

  // Consultar comandos ensinados
  if (
    text === "listar comandos" ||
    text === "quais comandos voce aprendeu"
  ) {
    const commands = loadCustomCommands();

    if (!commands.length) {
      return "Ainda não aprendi nenhum comando personalizado.";
    }

    return "Meus comandos personalizados:\n" +
      commands.map((item, i) =>
        `${i + 1}. ${item.trigger} → ${item.reply}`
      ).join("\n");
  }

  // Apagar comando
  const removeMatch = original.match(
    /(?:apague|remova|esqueca)\s+comando\s+(.+)/i
  );

  if (removeMatch) {
    const target = normalize(removeMatch[1]);
    const commands = loadCustomCommands();

    const filtered = commands.filter(
      item => normalize(item.trigger) !== target
    );

    if (filtered.length === commands.length) {
      return "Não encontrei esse comando personalizado.";
    }

    saveCustomCommands(filtered);
    return "Comando personalizado removido.";
  }

  // Executar comando aprendido
  const found = loadCustomCommands().find(
    item => normalize(item.trigger) === text
  );

  if (found) {
    return found.reply;
  }

  return null;
}

let history = [];
let deferredInstall = null;

// ==========================================
// HISTÓRICO PERMANENTE
// ==========================================

function saveHistory() {
  try {
    // Mantém as últimas 200 mensagens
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

  } catch (error) {
    console.error("Erro ao carregar histórico:", error);
    return [];
  }
}

function restoreHistory() {
  history = loadHistory();

  history.forEach(item => {
    addMessage(
      item.text,
      item.role === "user" ? "user" : "jarvis"
    );
  });

  if (history.length > 0) {
    $("status").textContent = "Histórico recuperado";
  } else {
    $("status").textContent = "JARVIS operacional";
  }
}

// ==========================================
// MEMÓRIA PESSOAL
// ==========================================

function loadMemory() {
  try {
    return JSON.parse(
      localStorage.getItem(MEMORY_KEY) || "[]"
    );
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

    return true;
  } catch {
    return false;
  }
}

// ==========================================
// NORMALIZAÇÃO
// ==========================================

function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?!.,]/g, "")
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
// INTERFACE
// ==========================================

function addMessage(text, who) {
  const item = document.createElement("article");

  item.className = `msg ${who}`;

  const label = document.createElement("span");
  label.className = "who";
  label.textContent = who === "user" ? "VOCÊ" : "JARVIS";

  const body = document.createElement("p");
  body.textContent = text;

  item.append(label, body);
  messages.append(item);

  messages.scrollTop = messages.scrollHeight;

  return body;
}

// ==========================================
// VOZ
// ==========================================

function speak(text) {
  if (!("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = "pt-BR";
  utterance.rate = 1;
  utterance.pitch = 0.85;

  const voices = speechSynthesis.getVoices();

  const pt = voices.find(v =>
    v.lang.toLowerCase().startsWith("pt-br")
  );

  if (pt) utterance.voice = pt;

  speechSynthesis.speak(utterance);
}

// ==========================================
// COMANDOS DE MEMÓRIA
// ==========================================

function localCommand(message) {
  const original = message.trim();
  const text = normalize(original);
const learnedReply = customCommand(original);

if (learnedReply !== null) {
  return learnedReply;
}
  let memory = loadMemory();

  // Guardar informação
  const rememberMatch = original.match(
    /(?:lembre(?:-se)?(?:\s+de)?|guarde|memorize)\s+(?:que\s+)?(.+)/i
  );

  if (rememberMatch) {
    const fact = rememberMatch[1]
      .trim()
      .replace(/[.!?]+$/, "");

    if (!fact) {
      return "Qual informação você deseja que eu lembre?";
    }

    memory.push(fact);

    if (saveMemory(memory)) {
      return `Informação armazenada: ${fact}`;
    }

    return "Não consegui salvar essa informação.";
  }

  // Consultar memória
  if (
    text.includes("o que voce lembra") ||
    text.includes("o que voce sabe sobre mim") ||
    text.includes("minha memoria") ||
    text === "listar memoria"
  ) {
    if (memory.length === 0) {
      return "Minha memória ainda está vazia.";
    }

    return "Estas são as informações que guardei:\n" +
      memory.map((item, index) =>
        `${index + 1}. ${item}`
      ).join("\n");
  }

  // Apagar memória completa
  if (
    text === "esqueca tudo" ||
    text === "apague toda a memoria" ||
    text === "limpe minha memoria"
  ) {
    saveMemory([]);
    return "Minha memória pessoal foi apagada.";
  }

  // Apagar informação específica
  const forgetMatch = original.match(
    /(?:esqueca|apague|remova)\s+(.+)/i
  );

  if (forgetMatch) {
    const target = normalize(forgetMatch[1]);

    const filtered = memory.filter(item =>
      !normalize(item).includes(target)
    );

    if (filtered.length === memory.length) {
      return "Não encontrei essa informação na minha memória.";
    }

    saveMemory(filtered);

    return "Informação removida da minha memória.";
  }

  // Data
  if (
    text.includes("que dia e hoje") ||
    text === "data de hoje"
  ) {
    return `Hoje é ${new Date().toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    })}.`;
  }

  // Hora
  if (
    text.includes("que horas sao") ||
    text === "horas"
  ) {
    return `Agora são ${new Date().toLocaleTimeString("pt-BR")}.`;
  }

  // Identidade
  if (text.includes("quem e voce")) {
    return "Sou o JARVIS, seu assistente virtual.";
  }

  // Capacidades
  if (
    text.includes("o que voce consegue fazer") ||
    text.includes("o que voce faz") ||
    text === "ajuda"
  ) {
    return "Posso conversar, reconhecer comandos programados, utilizar memória local, recuperar seu histórico, falar por voz e informar data e hora.";
  }

  // Saudações
  if (
    text === "ola" ||
    text === "ola jarvis" ||
    text === "oi jarvis"
  ) {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  if (
    text.includes("obrigado") ||
    text.includes("obrigada")
  ) {
    return "Disponha! Estou pronto para ajudar.";
  }

  return null;
}

// ==========================================
// APAGAR HISTÓRICO
// ==========================================

function clearHistory() {
  const confirmed = window.confirm(
    "Deseja apagar todo o histórico de conversas? Sua memória pessoal será preservada."
  );

  if (!confirmed) return;

  history = [];

  localStorage.removeItem(HISTORY_KEY);

  messages.innerHTML = "";

  const reply = addMessage(
    "Histórico apagado. Minha memória pessoal continua preservada.",
    "jarvis"
  );

  $("status").textContent = "JARVIS operacional";
}

// ==========================================
// PROCESSAMENTO DAS MENSAGENS
// ==========================================

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = input.value.trim();

  if (!message) return;

  input.value = "";

  const normalized = normalize(message);

  // Comando para apagar histórico
  if (
    normalized === "limpar historico" ||
    normalized === "apagar historico" ||
    normalized === "apague minhas conversas"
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

  $("status").textContent = "Processando comando...";

  const replyNode = addMessage(
    "Processando sua solicitação...",
    "jarvis"
  );

  try {
    let reply = localCommand(message);

    // Consulta o servidor quando não for comando local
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
          data.error || "Não foi possível acessar o servidor."
        );
      }

      reply = data.reply;
    }

    replyNode.textContent = reply;

    history.push({
      role: "assistant",
      text: reply
    });

    saveHistory();

    speak(reply);

    $("status").textContent = "JARVIS operacional";

  } catch (error) {
    replyNode.textContent =
      `Não consegui processar sua solicitação. ${error.message}`;

    history.push({
      role: "assistant",
      text: replyNode.textContent
    });

    saveHistory();

    $("status").textContent = "Verifique a conexão";
  }
});

// ==========================================
// MICROFONE
// ==========================================

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition) {
  const recognition = new SpeechRecognition();

  recognition.lang = "pt-BR";
  recognition.interimResults = false;

  recognition.onstart = () => {
    $("status").textContent = "Estou ouvindo...";
  };

  recognition.onresult = (event) => {
    input.value = event.results[0][0].transcript;
    input.focus();
  };

  recognition.onerror = () => {
    $("status").textContent =
      "Não foi possível reconhecer a voz";
  };

  recognition.onend = () => {
    if ($("status").textContent === "Estou ouvindo...") {
      $("status").textContent = "JARVIS operacional";
    }
  };

  $("mic").addEventListener("click", () => {
    recognition.start();
  });

} else {
  $("mic").addEventListener("click", () => {
    alert(
      "Reconhecimento de voz não disponível. Tente pelo Chrome."
    );
  });
}

// ==========================================
// INSTALAÇÃO PWA
// ==========================================

window.addEventListener("beforeinstallprompt", (event) => {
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
// SERVICE WORKER
// ==========================================

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch(error => console.error(error));
  });
}

// ==========================================
// INICIALIZAÇÃO
// ==========================================

restoreHistory();
