
"use strict";

/* ==========================================
   JARVIS 10.0 - NÚCLEO PRINCIPAL
========================================== */

(() => {
  const $ = id => document.getElementById(id);

  const MEMORY_KEY = "jarvis_memoria_v3";
  const HISTORY_KEY = "jarvis_historico_v5";
  const COMMANDS_KEY = "jarvis_comandos_v6";

  const form = $("chatForm");
  const input = $("prompt");
  const messages = $("messages");
  const sendButton = $("sendButton");

  let history = [];
  let commands = [];
  let isSending = false;
  let recognition = null;
  let deferredInstallPrompt = null;

  /* ==========================================
     PROTEÇÃO DOS FORMULÁRIOS
  ========================================== */

  if (!form || !input || !messages) {
    console.error("JARVIS: elementos principais não encontrados.");
    return;
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
  });

  const commandForm = $("commandForm");

  if (commandForm) {
    commandForm.addEventListener("submit", event => {
      event.preventDefault();
      salvarComando();
    });
  }

  /* ==========================================
     ARMAZENAMENTO LOCAL
  ========================================== */

  function carregarJSON(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error("Erro ao carregar armazenamento:", error);
      return fallback;
    }
  }

  function salvarJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Erro ao salvar armazenamento:", error);
      return false;
    }
  }

  history = carregarJSON(HISTORY_KEY, []);
  commands = carregarJSON(COMMANDS_KEY, []);

  if (!Array.isArray(history)) history = [];
  if (!Array.isArray(commands)) commands = [];

  /* ==========================================
     NORMALIZAÇÃO
  ========================================== */

  function normalizar(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  /* ==========================================
     INTERFACE DO CHAT
  ========================================== */

  function adicionarMensagem(role, texto, salvar = true) {
    const message = document.createElement("div");

    message.className = role === "user"
      ? "message user-message"
      : "message jarvis-message";

    const author = document.createElement("div");
    author.className = "message-author";
    author.textContent = role === "user" ? "VOCÊ" : "JARVIS";

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = texto;

    message.append(author, content);
    messages.appendChild(message);

    messages.scrollTop = messages.scrollHeight;

    if (salvar) {
      history.push({
        role,
        text: texto
      });

      history = history.slice(-80);
      salvarJSON(HISTORY_KEY, history);
    }

    return message;
  }

  function restaurarHistorico() {
    messages.replaceChildren();

    if (history.length === 0) {
      adicionarMensagem(
        "model",
        "Olá! Sistemas iniciados. Estou pronto para ajudar.",
        false
      );
      return;
    }

    history.forEach(item => {
      if (item && typeof item.text === "string") {
        adicionarMensagem(item.role, item.text, false);
      }
    });
  }

  function mostrarDigitando() {
    const message = document.createElement("div");
    message.className = "message jarvis-message";
    message.id = "typingMessage";
    message.textContent = "JARVIS está processando...";
    messages.appendChild(message);
    messages.scrollTop = messages.scrollHeight;
  }

  function removerDigitando() {
    $("typingMessage")?.remove();
  }

  /* ==========================================
     STATUS
  ========================================== */

  function atualizarStatus(texto, estado = "normal") {
    const status = $("status");

    if (!status) return;

    status.textContent = texto;
    status.style.color =
      estado === "erro" ? "#ff647c" :
      estado === "sucesso" ? "#35e6a0" :
      "#00d9ff";
  }

  function atualizarPainel() {
    if ($("systemState")) {
      $("systemState").textContent = "Operacional";
    }

    if ($("memoryState")) {
      $("memoryState").textContent = "Ativa";
    }

    if ($("voiceState")) {
      $("voiceState").textContent =
        "speechSynthesis" in window ? "Disponível" : "Indisponível";
    }
  }

  /* ==========================================
     RELÓGIO
  ========================================== */

  function atualizarRelogio() {
    const clock = $("clock");

    if (clock) {
      clock.textContent = new Date().toLocaleTimeString("pt-BR");
    }
  }

  atualizarRelogio();
  setInterval(atualizarRelogio, 1000);

  /* ==========================================
     VERIFICAÇÃO DO SERVIDOR
  ========================================== */

  async function verificarServidor() {
    const connection = $("connectionState");

    try {
      const response = await fetch("/api/status", {
        cache: "no-store"
      });

      if (!response.ok) throw new Error("Servidor indisponível.");

      const data = await response.json();

      if (connection) {
        connection.textContent = "Conectado";
      }

      atualizarStatus("Sistemas operacionais", "sucesso");

      if (data.geminiConfigurado) {
        atualizarStatus("Gemini configurado", "sucesso");
      } else {
        atualizarStatus("Gemini não configurado", "erro");
      }

      return data;
    } catch (error) {
      if (connection) {
        connection.textContent = "Desconectado";
      }

      atualizarStatus("Servidor indisponível", "erro");
      return null;
    }
  }

  /* ==========================================
     MEMÓRIA LOCAL
  ========================================== */

  function salvarMemoria(texto) {
    const memoria = carregarJSON(MEMORY_KEY, []);

    if (!Array.isArray(memoria)) return;

    memoria.push({
      texto,
      data: new Date().toISOString()
    });

    salvarJSON(MEMORY_KEY, memoria.slice(-100));
  }

  /* ==========================================
     COMANDOS PERSONALIZADOS
  ========================================== */

  function atualizarCentralComandos() {
    const list = $("commandList");
    const count = $("commandCount");

    if (!list) return;

    list.replaceChildren();

    if (count) {
      count.textContent = `${commands.length} comandos`;
    }

    commands.forEach((command, index) => {
      const item = document.createElement("div");
      item.className = "command-item";

      const info = document.createElement("div");

      const trigger = document.createElement("p");
      trigger.textContent = `Quando eu disser: ${command.trigger}`;

      const response = document.createElement("small");
      response.textContent = `Responder: ${command.response}`;

      info.append(trigger, response);

      const actions = document.createElement("div");
      actions.className = "command-actions";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Editar";

      edit.addEventListener("click", () => {
        editarComando(index);
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Excluir";
      remove.className = "delete-command";

      remove.addEventListener("click", () => {
        excluirComando(index);
      });

      actions.append(edit, remove);
      item.append(info, actions);
      list.appendChild(item);
    });
  }

  function salvarComando() {
    const triggerInput = $("commandTrigger");
    const responseInput = $("commandResponse");

    const trigger = triggerInput.value.trim();
    const response = responseInput.value.trim();

    if (!trigger || !response) return;

    const existente = commands.findIndex(
      item => normalizar(item.trigger) === normalizar(trigger)
    );

    const command = { trigger, response };

    if (existente >= 0) {
      commands[existente] = command;
    } else {
      commands.push(command);
    }

    salvarJSON(COMMANDS_KEY, commands);

    triggerInput.value = "";
    responseInput.value = "";

    atualizarCentralComandos();
    atualizarStatus("Comando salvo", "sucesso");
  }

  function editarComando(index) {
    const command = commands[index];

    if (!command) return;

    $("commandTrigger").value = command.trigger;
    $("commandResponse").value = command.response;

    commands.splice(index, 1);
    salvarJSON(COMMANDS_KEY, commands);
    atualizarCentralComandos();

    $("commandTrigger").focus();
  }

  function excluirComando(index) {
    if (!commands[index]) return;

    commands.splice(index, 1);

    salvarJSON(COMMANDS_KEY, commands);
    atualizarCentralComandos();
  }

  function executarComando(texto) {
    const comando = normalizar(texto);

    const encontrado = commands.find(
      item => normalizar(item.trigger) === comando
    );

    return encontrado ? encontrado.response : null;
  }

  /* ==========================================
     RESPOSTAS LOCAIS
  ========================================== */

  function responderLocal(texto) {
    const mensagem = normalizar(texto);

    const comando = executarComando(texto);

    if (comando) return comando;

    if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai)$/.test(mensagem)) {
      return "Olá! Estou pronto para ajudar. O que deseja fazer?";
    }

    if (mensagem.includes("quem e voce")) {
      return "Sou o JARVIS 10.0, seu assistente virtual pessoal com inteligência artificial Gemini.";
    }

    if (
      mensagem.includes("que horas sao") ||
      mensagem.includes("horas agora")
    ) {
      return `Agora são ${new Date().toLocaleTimeString("pt-BR")}.`;
    }

    if (mensagem.includes("que dia e hoje")) {
      return `Hoje é ${new Date().toLocaleDateString("pt-BR")}.`;
    }

    return null;
  }

  /* ==========================================
     VOZ
  ========================================== */

  function falar(texto) {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(texto);

    utterance.lang = "pt-BR";
    utterance.rate = 1;
    utterance.pitch = 1;

    window.speechSynthesis.speak(utterance);
  }

  /* ==========================================
     COMUNICAÇÃO COM GEMINI
  ========================================== */

  async function enviarMensagem(texto) {
    if (isSending) return;

    isSending = true;

    if (sendButton) {
      sendButton.disabled = true;
      sendButton.textContent = "Aguarde...";
    }

    adicionarMensagem("user", texto);
    salvarMemoria(`Usuário: ${texto}`);

    mostrarDigitando();
    atualizarStatus("Processando mensagem");

    try {
      const respostaLocal = responderLocal(texto);

      if (respostaLocal) {
        removerDigitando();
        adicionarMensagem("model", respostaLocal);
        salvarMemoria(`JARVIS: ${respostaLocal}`);
        falar(respostaLocal);
        return;
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: texto,
          history: history.slice(0, -1)
        })
      });

      const data = await response.json();

      if (!response.ok || data.status !== "success") {
        throw new Error(data.error || "Erro ao consultar o servidor.");
      }

      const resposta = data.reply || data.resposta;

      if (!resposta) {
        throw new Error("O servidor não retornou uma resposta.");
      }

      removerDigitando();
      adicionarMensagem("model", resposta);
      salvarMemoria(`JARVIS: ${resposta}`);

      atualizarStatus(
        data.origem === "gemini" ? "Gemini conectado" : "Resposta local",
        "sucesso"
      );

      falar(resposta);

    } catch (error) {
      removerDigitando();

      const aviso =
        "Não consegui obter uma resposta. Verifique sua conexão e tente novamente.";

      adicionarMensagem("model", aviso);
      atualizarStatus("Falha na comunicação", "erro");

      console.error("JARVIS:", error);

    } finally {
      removerDigitando();
      isSending = false;

      if (sendButton) {
        sendButton.disabled = false;
        sendButton.textContent = "Enviar";
      }

      input.focus();
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();

    const texto = input.value.trim();

    if (!texto || isSending) return;

    input.value = "";
    enviarMensagem(texto);
  });

  /* ==========================================
     RECONHECIMENTO DE VOZ
  ========================================== */

  function configurarVoz() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    const mic = $("mic");

    if (!SpeechRecognition || !mic) {
      if ($("voiceState")) {
        $("voiceState").textContent = "Indisponível";
      }
      return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = "pt-BR";
    recognition.continuous = false;
    recognition.interimResults = false;

    mic.addEventListener("click", () => {
      try {
        recognition.start();
      } catch (error) {
        atualizarStatus("Microfone ocupado", "erro");
      }
    });

    recognition.onstart = () => {
      mic.classList.add("listening");
      atualizarStatus("Ouvindo...");
    };

    recognition.onresult = event => {
      const texto = event.results[0][0].transcript;

      input.value = texto;
      input.focus();
    };

    recognition.onerror = () => {
      atualizarStatus("Falha no reconhecimento de voz", "erro");
    };

    recognition.onend = () => {
      mic.classList.remove("listening");
    };
  }

  /* ==========================================
     LIMPAR CONVERSA
  ========================================== */

  $("clearHistory")?.addEventListener("click", () => {
    history = [];

    salvarJSON(HISTORY_KEY, history);

    restaurarHistorico();
    atualizarStatus("Conversa limpa", "sucesso");
  });

  /* ==========================================
     INSTALAÇÃO PWA
  ========================================== */

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();

    deferredInstallPrompt = event;

    const button = $("install");

    if (button) button.hidden = false;
  });

  $("install")?.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;

    deferredInstallPrompt.prompt();

    await deferredInstallPrompt.userChoice;

    deferredInstallPrompt = null;
    $("install").hidden = true;
  });

  window.addEventListener("appinstalled", () => {
    atualizarStatus("JARVIS instalado", "sucesso");
  });

  /* ==========================================
     CONEXÃO
  ========================================== */

  window.addEventListener("online", verificarServidor);

  window.addEventListener("offline", () => {
    atualizarStatus("Sem conexão com a internet", "erro");

    if ($("connectionState")) {
      $("connectionState").textContent = "Offline";
    }
  });

  /* ==========================================
     SERVICE WORKER
  ========================================== */

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      try {
        await navigator.serviceWorker.register("/sw.js");
        console.log("JARVIS: Service Worker registrado.");
      } catch (error) {
        console.error("JARVIS: erro no Service Worker:", error);
      }
    });
  }

  /* ==========================================
     TRATAMENTO GLOBAL DE ERROS
  ========================================== */

  window.addEventListener("error", event => {
    console.error("Erro JavaScript:", event.message);
  });

  window.addEventListener("unhandledrejection", event => {
    console.error("Erro assíncrono:", event.reason);
  });

  /* ==========================================
     INICIALIZAÇÃO
  ========================================== */

  function inicializar() {
    restaurarHistorico();
    atualizarCentralComandos();
    atualizarPainel();
    configurarVoz();
    verificarServidor();

    console.log("JARVIS 10.0 inicializado.");
  }

  inicializar();

})();
