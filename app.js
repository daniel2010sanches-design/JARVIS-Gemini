
"use strict";

(() => {
  // ==========================================
  // JARVIS 12.0 - NÚCLEO INTELIGENTE
  // ==========================================

  const VERSION = "12.0.0";
  const $ = id => document.getElementById(id);
  const API = "/api";

  const form = $("chatForm");
  const input = $("prompt");
  const messages = $("messages");
  const mic = $("mic");

  if (!form || !input || !messages) {
    console.error("JARVIS: elementos principais não encontrados.");
    return;
  }

  const KEYS = {
    memory: "jarvis_memoria_v12",
    history: "jarvis_historico_v12",
    commands: "jarvis_comandos_v12",
    session: "jarvis_session_v12",
    settings: "jarvis_config_v12"
  };

  const DEFAULT_SETTINGS = {
    voice: true,
    autoSpeak: false,
    speechRate: 1
  };

  let history = load(KEYS.history, []);
  let memories = load(KEYS.memory, []);
  let commands = load(KEYS.commands, []);
  let settings = {
    ...DEFAULT_SETTINGS,
    ...load(KEYS.settings, {})
  };

  let sessionId = localStorage.getItem(KEYS.session);
  let busy = false;
  let recognition = null;
  let typingElement = null;
  let installPrompt = null;
  let availableVoices = [];

  // ==========================================
  // ARMAZENAMENTO SEGURO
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
      console.error("JARVIS: erro ao salvar dados.", error);
      return false;
    }
  }

  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  function setStatus(message, online = true) {
    setText("status", message);
    setText("systemState", message);
    setText("connectionState", online ? "Conectado" : "Desconectado");
  }

  function normalizar(texto) {
    return String(texto || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ");
  }

  // ==========================================
  // INTERFACE
  // ==========================================

  function adicionarMensagem(role, text, options = {}) {
    const article = document.createElement("article");

    article.className =
      `message ${role === "user" ? "user-message" : "jarvis-message"}`;

    const heading = document.createElement("strong");
    heading.textContent = role === "user" ? "VOCÊ" : "JARVIS";

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = String(text);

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

    const validHistory = history
      .filter(item =>
        item &&
        ["user", "model"].includes(item.role) &&
        typeof item.text === "string"
      )
      .slice(-60);

    validHistory.forEach(item => {
      adicionarMensagem(item.role, item.text);
    });

    if (!validHistory.length) {
      adicionarMensagem(
        "model",
        "Olá! Sistemas iniciados. JARVIS 12.0 pronto para ajudar."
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
  // MEMÓRIA INTELIGENTE
  // ==========================================

  function adicionarMemoria(texto) {
    const value = String(texto || "").trim();

    if (!value || value.length > 500) return;

    const exists = memories.some(
      item => normalizar(item) === normalizar(value)
    );

    if (exists) return;

    memories.push(value);
    memories = memories.slice(-150);

    save(KEYS.memory, memories);
    atualizarPainel();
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

      if (match?.[1]) {
        adicionarMemoria(regra.prefix + match[1].trim());
      }
    }
  }

  function recuperarMemorias(texto) {
    if (!memories.length) return [];

    const palavras = normalizar(texto)
      .split(" ")
      .filter(word => word.length > 2);

    return memories
      .map(memory => {
        const normalized = normalizar(memory);

        const score = palavras.reduce(
          (total, word) =>
            total + (normalized.includes(word) ? 1 : 0),
          0
        );

        return { memory, score };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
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

      if (!response.ok) {
        throw new Error("Não foi possível iniciar a sessão.");
      }

      const data = await response.json();

      if (data.sessionId) {
        sessionId = data.sessionId;
        localStorage.setItem(KEYS.session, sessionId);
      }
    } catch (error) {
      console.warn("JARVIS: sessão local mantida.", error);
    }
  }

  // ==========================================
  // COMANDOS PERSONALIZADOS
  // ==========================================

  function executarComando(texto) {
    const frase = normalizar(texto);

    const comando = commands.find(item =>
      normalizar(item.trigger) === frase
    );

    return comando ? comando.response : null;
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
        save(KEYS.commands, commands);
        renderizarComandos();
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

      const existing = commands.find(item =>
        normalizar(item.trigger) === normalizar(trigger)
      );

      if (existing) {
        existing.response = response;
      } else {
        commands.push({
          id: Date.now(),
          trigger,
          response
        });
      }

      commands = commands.slice(-100);
      save(KEYS.commands, commands);

      $("commandTrigger").value = "";
      $("commandResponse").value = "";

      renderizarComandos();
    });
  }

  // ==========================================
  // SISTEMA DE VOZ
  // ==========================================

  function carregarVozes() {
    if (!("speechSynthesis" in window)) return;

    availableVoices = speechSynthesis.getVoices();
  }

  function falar(texto) {
    if (
      !settings.voice ||
      !("speechSynthesis" in window) ||
      !texto
    ) return;

    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(
      String(texto)
    );

    utterance.lang = "pt-BR";
    utterance.rate = Math.min(
      2,
      Math.max(0.5, Number(settings.speechRate) || 1)
    );

    const voice = availableVoices.find(item =>
      item.lang.toLowerCase().startsWith("pt-br")
    ) || availableVoices.find(item =>
      item.lang.toLowerCase().startsWith("pt")
    );

    if (voice) utterance.voice = voice;

    speechSynthesis.speak(utterance);
  }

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
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setText("voiceState", "Ouvindo...");
      mic.classList.add("listening");
    };

    recognition.onresult = event => {
      const transcript = event.results?.[0]?.[0]?.transcript;

      if (transcript) {
        input.value = transcript;
        enviarMensagem();
      }
    };

    recognition.onerror = event => {
      console.warn("JARVIS: erro de reconhecimento de voz.", event.error);
      setText("voiceState", "Voz indisponível");
    };

    recognition.onend = () => {
      mic.classList.remove("listening");
      setText("voiceState", "Voz disponível");
    };

    mic.addEventListener("click", () => {
      try {
        if (busy) return;
        recognition.start();
      } catch (error) {
        console.warn("Reconhecimento já iniciado.");
      }
    });

    setText("voiceState", "Voz disponível");
  }

  // ==========================================
  // COMUNICAÇÃO COM GEMINI
  // ==========================================

  async function enviarMensagem() {
    if (busy) return;

    const message = input.value.trim();

    if (!message) return;

    const comando = executarComando(message);

    if (comando !== null) {
      adicionarMensagem("user", message);
      adicionarMensagem("model", comando);

      history.push(
        { role: "user", text: message },
        { role: "model", text: comando }
      );

      history = history.slice(-120);
      save(KEYS.history, history);

      input.value = "";

      if (settings.autoSpeak) falar(comando);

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

    history = history.slice(-120);
    save(KEYS.history, history);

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

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error("O servidor retornou uma resposta inválida.");
      }

      if (!response.ok || !data.sucesso) {
        throw new Error(
          data.erro || `Erro do servidor (${response.status}).`
        );
      }

      removerDigitando();

      const answer =
        data.resposta || "Não recebi uma resposta do Gemini.";

      adicionarMensagem("model", answer, {
        origin: data.origem === "gemini"
          ? `Gemini • ${data.modelo || "IA"}`
          : "Resposta local"
      });

      history.push({
        role: "model",
        text: answer
      });

      history = history.slice(-120);
      save(KEYS.history, history);

      setStatus("Sistemas operacionais", true);

      if (settings.autoSpeak) {
        falar(answer);
      }

    } catch (error) {
      console.error("JARVIS:", error);

      removerDigitando();

      adicionarMensagem(
        "model",
        "Não consegui concluir sua solicitação. " +
        "Verifique sua conexão e tente novamente."
      );

      setStatus("Erro de comunicação", false);

    } finally {
      busy = false;
      input.disabled = false;
      input.focus();
    }
  }

  // ==========================================
  // LIMPEZA DO HISTÓRICO
  // ==========================================

  const clearButton = $("clearHistory");

  if (clearButton) {
    clearButton.addEventListener("click", async () => {
      if (!confirm("Deseja apagar o histórico de conversas?")) {
        return;
      }

      history = [];
      save(KEYS.history, history);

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
          console.warn("JARVIS: não foi possível limpar a sessão.");
        }
      }

      sessionId = null;
      localStorage.removeItem(KEYS.session);

      iniciarSessao();
    });
  }

  // ==========================================
  // CONFIGURAÇÕES
  // ==========================================

  function criarConfiguracao() {
    const container = $("jarvisSettings");
    if (!container) return;

    container.innerHTML = "";

    function criarCheckbox(texto, propriedade) {
      const label = document.createElement("label");
      label.textContent = `${texto} `;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(settings[propriedade]);

      checkbox.addEventListener("change", () => {
        settings[propriedade] = checkbox.checked;
        save(KEYS.settings, settings);

        if (propriedade === "voice" && !checkbox.checked) {
          speechSynthesis?.cancel?.();
        }
      });

      label.appendChild(checkbox);
      container.appendChild(label);
    }

    criarCheckbox(
      "Responder por voz automaticamente",
      "autoSpeak"
    );

    criarCheckbox(
      "Habilitar síntese de voz",
      "voice"
    );

    const rateLabel = document.createElement("label");
    rateLabel.textContent = "Velocidade da voz ";

    const rate = document.createElement("input");
    rate.type = "range";
    rate.min = "0.5";
    rate.max = "2";
    rate.step = "0.1";
    rate.value = String(settings.speechRate);

    const rateValue = document.createElement("span");
    rateValue.textContent = `${rate.value}x`;

    rate.addEventListener("input", () => {
      settings.speechRate = Number(rate.value);
      rateValue.textContent = `${rate.value}x`;
      save(KEYS.settings, settings);
    });

    rateLabel.append(rate, rateValue);
    container.appendChild(rateLabel);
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
      installButton.hidden = true;
    });
  }

  window.addEventListener("appinstalled", () => {
    installPrompt = null;

    if (installButton) {
      installButton.hidden = true;
    }
  });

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
  // DIAGNÓSTICO DO SERVIDOR
  // ==========================================

  async function verificarServidor() {
    try {
      const response = await fetch(`${API}/status`);

      if (!response.ok) {
        throw new Error("Servidor indisponível.");
      }

      const data = await response.json();

      const conectado = Boolean(data.geminiConfigurado);

      setStatus(
        conectado
          ? "Sistemas operacionais"
          : "Gemini não configurado",
        conectado
      );

      setText(
        "systemState",
        `JARVIS ${VERSION}`
      );

      setText(
        "connectionState",
        conectado ? "Conectado" : "Gemini indisponível"
      );

    } catch (error) {
      console.warn("JARVIS: diagnóstico indisponível.", error);
      setStatus("Servidor indisponível", false);
    }
  }

  window.addEventListener("online", verificarServidor);

  window.addEventListener("offline", () => {
    setStatus("Sem conexão", false);
  });

  // ==========================================
  // FORMULÁRIO
  // ==========================================

  form.addEventListener("submit", event => {
    event.preventDefault();
    enviarMensagem();
  });

  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      input.value = "";
    }
  });

  // ==========================================
  // SERVICE WORKER
  // ==========================================

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js")
        .catch(error => {
          console.warn("JARVIS: Service Worker:", error);
        });
    });
  }

  // ==========================================
  // INICIALIZAÇÃO
  // ==========================================

  carregarVozes();

  if ("speechSynthesis" in window) {
    speechSynthesis.onvoiceschanged = carregarVozes;
  }

  restaurarHistorico();
  renderizarComandos();
  configurarComandos();
  configurarReconhecimento();
  criarConfiguracao();
  atualizarPainel();
  verificarServidor();

  if (!sessionId) {
    iniciarSessao();
  }

  console.log(`JARVIS ${VERSION} iniciado.`);
})();
