
"use strict";

(() => {
  // ==========================================
  // JARVIS 11.0 - NÚCLEO DO APLICATIVO
  // ==========================================

  const $ = id => document.getElementById(id);

  const form = $("chatForm");
  const input = $("prompt");
  const messages = $("messages");
  const mic = $("mic");

  if (!form || !input || !messages) {
    console.error("JARVIS: elementos principais não encontrados.");
    return;
  }

  const API = "/api";
  const MEMORY_KEY = "jarvis_memoria_v11";
  const HISTORY_KEY = "jarvis_historico_v11";
  const COMMANDS_KEY = "jarvis_comandos_v11";
  const SESSION_KEY = "jarvis_session_v11";
  const SETTINGS_KEY = "jarvis_config_v11";

  let history = load(HISTORY_KEY, []);
  let memories = load(MEMORY_KEY, []);
  let commands = load(COMMANDS_KEY, []);
  let settings = load(SETTINGS_KEY, {
    voice: true,
    speechRate: 1,
    autoSpeak: false
  });

  let sessionId = localStorage.getItem(SESSION_KEY);
  let busy = false;
  let recognition = null;
  let typingElement = null;
  let installPrompt = null;

  // ==========================================
  // ARMAZENAMENTO
  // ==========================================

  function load(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Erro ao salvar:", error);
      return false;
    }
  }

  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  function setStatus(text, online = true) {
    setText("systemState", text);
    setText("connectionState", online ? "Conectado" : "Desconectado");

    const status = $("status");
    if (status) status.textContent = text;
  }

  // ==========================================
  // INTERFACE DE MENSAGENS
  // ==========================================

  function adicionarMensagem(role, text, options = {}) {
    const article = document.createElement("article");
    article.className = `message ${role === "user" ? "user-message" : "jarvis-message"}`;

    const heading = document.createElement("strong");
    heading.textContent = role === "user" ? "VOCÊ" : "JARVIS";

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = text;

    article.append(heading, content);

    if (options.origin) {
      const info = document.createElement("small");
      info.textContent = options.origin;
      article.appendChild(info);
    }

    messages.appendChild(article);
    messages.scrollTop = messages.scrollHeight;

    return article;
  }

  function restaurarHistorico() {
    messages.innerHTML = "";

    history.slice(-60).forEach(item => {
      if (
        item &&
        ["user", "model"].includes(item.role) &&
        typeof item.text === "string"
      ) {
        adicionarMensagem(item.role, item.text);
      }
    });

    if (!history.length) {
      adicionarMensagem(
        "model",
        "Olá! Sistemas iniciados. Estou pronto para ajudar."
      );
    }
  }

  function mostrarDigitando() {
    removerDigitando();

    typingElement = adicionarMensagem(
      "model",
      "Processando sua solicitação..."
    );

    typingElement.classList.add("typing");
  }

  function removerDigitando() {
    if (typingElement) {
      typingElement.remove();
      typingElement = null;
    }
  }

  // ==========================================
  // MEMÓRIA INTELIGENTE LOCAL
  // ==========================================

  function adicionarMemoria(texto) {
    texto = String(texto || "").trim();

    if (!texto || texto.length > 500) return;

    if (!memories.includes(texto)) {
      memories.push(texto);
      memories = memories.slice(-100);
      save(MEMORY_KEY, memories);
      atualizarPainel();
    }
  }

  function aprenderComMensagem(texto) {
    const regras = [
      {
        regex: /(?:meu nome é|me chamo)\s+([^,.!?]+)/i,
        prefix: "Nome informado: "
      },
      {
        regex: /(?:eu prefiro|minha preferência é)\s+([^.!?]+)/i,
        prefix: "Preferência: "
      },
      {
        regex: /(?:lembre-se de|lembre que|guarde que)\s+([^.!?]+)/i,
        prefix: "Informação importante: "
      },
      {
        regex: /(?:meu projeto é|estou desenvolvendo)\s+([^.!?]+)/i,
        prefix: "Projeto: "
      }
    ];

    for (const regra of regras) {
      const match = texto.match(regra.regex);

      if (match && match[1]) {
        adicionarMemoria(regra.prefix + match[1].trim());
      }
    }
  }

  function recuperarMemorias(texto) {
    if (!memories.length) return [];

    const palavras = texto
      .toLowerCase()
      .split(/\W+/)
      .filter(word => word.length > 3);

    return memories
      .map(memory => {
        const lower = memory.toLowerCase();

        const score = palavras.reduce(
          (total, word) => total + (lower.includes(word) ? 1 : 0),
          0
        );

        return { memory, score };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map(item => item.memory);
  }

  function atualizarPainel() {
    setText("memoryState", `${memories.length} memórias`);
    setText("commandCount", String(commands.length));
  }

  // ==========================================
  // SESSÃO DO SERVIDOR
  // ==========================================

  async function iniciarSessao() {
    try {
      const response = await fetch(`${API}/session`, {
        method: "POST"
      });

      if (!response.ok) throw new Error("Falha na sessão");

      const data = await response.json();

      if (data.sessionId) {
        sessionId = data.sessionId;
        localStorage.setItem(SESSION_KEY, sessionId);
      }
    } catch (error) {
      console.warn("Sessão local mantida:", error);
    }
  }

  // ==========================================
  // COMANDOS PERSONALIZADOS
  // ==========================================

  function normalizar(texto) {
    return String(texto || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function executarComando(texto) {
    const frase = normalizar(texto);

    const comando = commands.find(item =>
      normalizar(item.trigger) === frase
    );

    if (!comando) return null;

    return comando.response;
  }

  function renderizarComandos() {
    const list = $("commandList");
    if (!list) return;

    list.innerHTML = "";

    commands.forEach((command, index) => {
      const item = document.createElement("div");
      item.className = "command-item";

      const description = document.createElement("span");
      description.textContent =
        `"${command.trigger}" → "${command.response}"`;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Excluir";

      remove.addEventListener("click", () => {
        commands.splice(index, 1);
        save(COMMANDS_KEY, commands);
        renderizarComandos();
        atualizarPainel();
      });

      item.append(description, remove);
      list.appendChild(item);
    });

    atualizarPainel();
  }

  function configurarComandos() {
    const saveButton = $("saveCommand");

    if (!saveButton) return;

    saveButton.addEventListener("click", () => {
      const trigger = $("commandTrigger")?.value.trim();
      const response = $("commandResponse")?.value.trim();

      if (!trigger || !response) {
        alert("Preencha o comando e a resposta.");
        return;
      }

      commands.push({
        id: Date.now(),
        trigger,
        response
      });

      commands = commands.slice(-100);
      save(COMMANDS_KEY, commands);

      $("commandTrigger").value = "";
      $("commandResponse").value = "";

      renderizarComandos();
    });
  }

  // ==========================================
  // VOZ - SÍNTESE
  // ==========================================

  function falar(texto) {
    if (
      !settings.voice ||
      !("speechSynthesis" in window) ||
      !texto
    ) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(texto);
    utterance.lang = "pt-BR";
    utterance.rate = settings.speechRate || 1;

    window.speechSynthesis.speak(utterance);
  }

  // ==========================================
  // VOZ - RECONHECIMENTO
  // ==========================================

  function configurarReconhecimento() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition || !mic) {
      setText("voiceState", "Voz indisponível");
      return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = "pt-BR";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setText("voiceState", "Ouvindo...");
      mic.classList.add("listening");
    };

    recognition.onresult = event => {
      input.value = event.results[0][0].transcript;
      enviarMensagem();
    };

    recognition.onerror = () => {
      setText("voiceState", "Voz disponível");
    };

    recognition.onend = () => {
      mic.classList.remove("listening");
      setText("voiceState", "Voz disponível");
    };

    mic.addEventListener("click", () => {
      try {
        recognition.start();
      } catch (error) {
        console.warn("Reconhecimento já iniciado.");
      }
    });
  }

  // ==========================================
  // COMUNICAÇÃO COM SERVIDOR
  // ==========================================

  async function enviarMensagem() {
    if (busy) return;

    const message = input.value.trim();

    if (!message) return;

    const comando = executarComando(message);

    if (comando !== null) {
      adicionarMensagem("user", message);
      adicionarMensagem("model", comando);
      falar(comando);

      history.push(
        { role: "user", text: message },
        { role: "model", text: comando }
      );

      save(HISTORY_KEY, history);
      input.value = "";
      return;
    }

    busy = true;
    input.disabled = true;

    adicionarMensagem("user", message);
    input.value = "";

    aprenderComMensagem(message);

    history.push({
      role: "user",
      text: message
    });

    save(HISTORY_KEY, history);

    mostrarDigitando();

    try {
      const relevantMemories = recuperarMemorias(message);

      const response = await fetch(`${API}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          history: history.slice(-20, -1),
          memory: relevantMemories,
          sessionId
        })
      });

      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(data.erro || "Erro de comunicação.");
      }

      removerDigitando();

      const answer = data.resposta || "Não recebi uma resposta.";

      adicionarMensagem(
        "model",
        answer,
        {
          origin: data.origem === "gemini"
            ? "Gemini"
            : "Resposta local"
        }
      );

      history.push({
        role: "model",
        text: answer
      });

      history = history.slice(-120);
      save(HISTORY_KEY, history);

      if (settings.autoSpeak) falar(answer);

    } catch (error) {
      console.error("JARVIS:", error);

      removerDigitando();

      adicionarMensagem(
        "model",
        "Não consegui obter uma resposta. Verifique sua conexão e tente novamente."
      );

      setStatus("Erro de comunicação", false);

    } finally {
      busy = false;
      input.disabled = false;
      input.focus();
    }
  }

  // ==========================================
  // LIMPAR HISTÓRICO
  // ==========================================

  const clearButton = $("clearHistory");

  if (clearButton) {
    clearButton.addEventListener("click", async () => {
      if (!confirm("Deseja apagar o histórico de conversas?")) {
        return;
      }

      history = [];
      save(HISTORY_KEY, history);

      messages.innerHTML = "";

      adicionarMensagem(
        "model",
        "Histórico limpo. Estou pronto para uma nova conversa."
      );

      if (sessionId) {
        try {
          await fetch(`${API}/clear`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ sessionId })
          });
        } catch (error) {
          console.warn("Não foi possível encerrar a sessão.");
        }
      }

      sessionId = null;
      localStorage.removeItem(SESSION_KEY);
      iniciarSessao();
    });
  }

  // ==========================================
  // CONTROLES DE CONFIGURAÇÃO
  // ==========================================

  function criarConfiguracao() {
    const container = $("jarvisSettings");

    if (!container) return;

    container.innerHTML = "";

    const label = document.createElement("label");
    label.textContent = "Responder por voz automaticamente ";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = settings.autoSpeak;

    checkbox.addEventListener("change", () => {
      settings.autoSpeak = checkbox.checked;
      save(SETTINGS_KEY, settings);
    });

    label.appendChild(checkbox);
    container.appendChild(label);

    const voiceLabel = document.createElement("label");
    voiceLabel.textContent = "Habilitar síntese de voz ";

    const voiceCheckbox = document.createElement("input");
    voiceCheckbox.type = "checkbox";
    voiceCheckbox.checked = settings.voice;

    voiceCheckbox.addEventListener("change", () => {
      settings.voice = voiceCheckbox.checked;
      save(SETTINGS_KEY, settings);
    });

    voiceLabel.appendChild(voiceCheckbox);
    container.appendChild(voiceLabel);
  }

  // ==========================================
  // INSTALAÇÃO PWA
  // ==========================================

  const installButton = $("installButton");

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;

    if (installButton) {
      installButton.hidden = false;
    }
  });

  if (installButton) {
    installButton.addEventListener("click", async () => {
      if (!installPrompt) return;

      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
    });
  }

  // ==========================================
  // RELÓGIO
  // ==========================================

  function atualizarRelogio() {
    const now = new Date();

    setText(
      "clock",
      now.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      })
    );

    setText(
      "date",
      now.toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long"
      })
    );
  }

  atualizarRelogio();
  setInterval(atualizarRelogio, 1000);

  // ==========================================
  // VERIFICAÇÃO DO SERVIDOR
  // ==========================================

  async function verificarServidor() {
    try {
      const response = await fetch(`${API}/status`);

      if (!response.ok) throw new Error("Servidor indisponível");

      const data = await response.json();

      setStatus(
        data.geminiConfigurado
          ? "Sistemas operacionais"
          : "Gemini não configurado",
        Boolean(data.geminiConfigurado)
      );

      setText("connectionState", "Conectado");
      setText("systemState", `JARVIS ${data.versao}`);

    } catch (error) {
      setStatus("Servidor indisponível", false);
    }
  }

  window.addEventListener("online", verificarServidor);

  window.addEventListener("offline", () => {
    setStatus("Sem conexão", false);
  });

  // ==========================================
  // ENVIO DO FORMULÁRIO
  // ==========================================

  form.addEventListener("submit", event => {
    event.preventDefault();
    enviarMensagem();
  });

  // ==========================================
  // SERVICE WORKER
  // ==========================================

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js")
        .catch(error => {
          console.warn("Service Worker:", error);
        });
    });
  }

  // ==========================================
  // INICIALIZAÇÃO
  // ==========================================

  restaurarHistorico();
  renderizarComandos();
  configurarComandos();
  configurarReconhecimento();
  criarConfiguracao();
  atualizarPainel();
  verificarServidor();
  iniciarSessao();

  console.log("JARVIS 11.0 iniciado.");
})();
