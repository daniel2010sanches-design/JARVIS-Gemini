
const $ = (id) => document.getElementById(id);

const form = $("chatForm");
const input = $("prompt");
const messages = $("messages");

let history = [];
let deferredInstall = null;

const MEMORY_KEY = "jarvis_memoria_v2";

// ==========================================
// MEMÓRIA PERSISTENTE
// ==========================================

function loadMemory() {
  try {
    return JSON.parse(localStorage.getItem(MEMORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveMemory(memory) {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
    return true;
  } catch {
    return false;
  }
}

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
// VOZ DO JARVIS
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
// COMANDOS LOCAIS E MEMÓRIA
// ==========================================

function localCommand(message) {
  const original = message.trim();
  const text = normalize(original);
  let memory = loadMemory();

  // Guardar uma informação
  const rememberMatch = original.match(
    /(?:lembre(?:-se)?(?:\s+de)?|guarde|memorize)\s+(?:que\s+)?(.+)/i
  );

  if (rememberMatch) {
    const fact = rememberMatch[1].trim().replace(/[.!?]+$/, "");

    if (!fact) {
      return "Qual informação você deseja que eu lembre?";
    }

    if (saveMemory([...memory, fact])) {
      return `Informação armazenada na minha memória: ${fact}`;
    }

    return "Não consegui salvar essa informação no navegador.";
  }

  // Consultar memória
  if (
    text.includes("o que voce lembra") ||
    text.includes("o que voce sabe sobre mim") ||
    text.includes("minha memoria") ||
    text === "listar memoria"
  ) {
    memory = loadMemory();

    if (memory.length === 0) {
      return "Minha memória ainda está vazia. Você pode dizer: lembre que minha turma é o 2º D.";
    }

    return "Estas são as informações que guardei:\n" +
      memory.map((item, index) => `${index + 1}. ${item}`).join("\n");
  }

  // Apagar toda a memória
  if (
    text === "esqueca tudo" ||
    text === "apague toda a memoria" ||
    text === "limpe minha memoria"
  ) {
    saveMemory([]);
    return "Minha memória local foi apagada.";
  }

  // Apagar uma informação específica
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

  // Data e hora
  if (text.includes("que horas sao") || text === "horas") {
    return `Agora são ${new Date().toLocaleTimeString("pt-BR")}.`;
  }

  if (text.includes("que dia e hoje") || text === "data de hoje") {
    return `Hoje é ${new Date().toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    })}.`;
  }

  // Identidade e funções
  if (
    text.includes("o que voce consegue fazer") ||
    text.includes("o que voce faz") ||
    text === "ajuda"
  ) {
    return "Sou o JARVIS, seu assistente virtual. Posso conversar por texto, responder comandos programados, falar por voz, informar data e hora e guardar informações na memória deste navegador. Minhas respostas ainda são limitadas porque não estou conectado a uma IA generativa.";
  }

  if (text.includes("quem e voce")) {
    return "Sou o JARVIS, um assistente virtual desenvolvido para auxiliar você.";
  }

  if (text.includes("ola jarvis") || text === "ola") {
    return "Olá! Sistemas iniciados. Estou pronto para ajudar.";
  }

  if (text.includes("obrigado") || text.includes("obrigada")) {
    return "Disponha! Estou pronto para ajudar.";
  }

  return null;
}

// ==========================================
// ENVIO DE MENSAGENS
// ==========================================

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = input.value.trim();
  if (!message) return;

  input.value = "";

  addMessage(message, "user");
  history.push({ role: "user", text: message });

  $("status").textContent = "Processando comando...";

  const replyNode = addMessage(
    "Processando sua solicitação...",
    "jarvis"
  );

  try {
    // Primeiro verifica os comandos locais
    let reply = localCommand(message);

    // Se não reconhecer, consulta o servidor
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
          data.error || "Não foi possível acessar o serviço."
        );
      }

      reply = data.reply;
    }

    replyNode.textContent = reply;

    history.push({
      role: "assistant",
      text: reply
    });

    speak(reply);
    $("status").textContent = "JARVIS operacional";

  } catch (error) {
    replyNode.textContent =
      `Não consegui processar sua solicitação. ${error.message}`;

    $("status").textContent = "Verifique a conexão";
  }
});

// ==========================================
// RECONHECIMENTO DE VOZ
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
      "O reconhecimento de voz não está disponível neste navegador. Tente pelo Chrome."
    );
  });
}

// ==========================================
// INSTALAÇÃO COMO APLICATIVO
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
      .catch(() => {});
  });
}
