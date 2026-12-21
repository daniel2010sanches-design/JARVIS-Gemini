const $ = (id) => document.getElementById(id);
const form = $("chatForm"), input = $("prompt"), messages = $("messages");
let history = [];
let deferredInstall = null;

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

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "pt-BR";
  utterance.rate = 1;
  utterance.pitch = 0.85;
  const voices = speechSynthesis.getVoices();
  const pt = voices.find(v => v.lang.toLowerCase().startsWith("pt-br"));
  if (pt) utterance.voice = pt;
  speechSynthesis.speak(utterance);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message) return;
  input.value = "";
  addMessage(message, "user");
  history.push({ role: "user", text: message });
  $("status").textContent = "Processando comando...";;
  const replyNode = addMessage("Processando sua solicitação...", "jarvis");
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history: history.slice(-12) })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível acessar o serviço.");
    replyNode.textContent = data.reply;
    history.push({ role: "assistant", text: data.reply });
    speak(data.reply);
    $("status").textContent = "JARVIS operacional";
  } catch (error) {
    replyNode.textContent = `Ainda não consegui conectar ao Gemini. ${error.message} Confira a configuração do servidor e tente novamente.`;
    $("status").textContent = "Aguardando configuração";
  }
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "pt-BR";
  recognition.interimResults = false;
  recognition.onstart = () => $("status").textContent = "Estou ouvindo...";
  recognition.onresult = (event) => { input.value = event.results[0][0].transcript; input.focus(); };
  recognition.onerror = () => $("status").textContent = "Não foi possível reconhecer a voz";
  recognition.onend = () => { if ($("status").textContent === "Estou ouvindo...") $("status").textContent = "Sistema iniciado"; };
  $("mic").addEventListener("click", () => recognition.start());
} else {
  $("mic").addEventListener("click", () => alert("O reconhecimento de voz não está disponível neste navegador. Tente pelo Chrome."));
}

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

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
