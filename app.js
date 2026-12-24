"use strict";

(() => {
  // JARVIS 12.1 - NÚCLEO INTELIGENTE
  const VERSION = "12.1.0";
  const API = "/api";
  const TIMEOUT_MS = 45000;
  const $ = id => document.getElementById(id);

  const form = $("chatForm");
  const input = $("prompt");
  const messages = $("messages");
  const mic = $("mic");

  if (!form || !input || !messages) {
    console.error("JARVIS: elementos principais não encontrados.");
    return;
  }

  // Mesmas chaves da versão 12: nada salvo é perdido.
  const KEYS = {
    memory: "jarvis_memoria_v12",
    history: "jarvis_historico_v12",
    commands: "jarvis_comandos_v12",
    session: "jarvis_session_v12",
    settings: "jarvis_config_v12"
  };

  const VOZES_GEMINI = [
    ["Charon", "Charon (masculina, padrão)"],
    ["Orus", "Orus (masculina)"],
    ["Fenrir", "Fenrir (masculina)"],
    ["Puck", "Puck (masculina)"],
    ["Kore", "Kore (feminina)"],
    ["Aoede", "Aoede (feminina)"]
  ];

  // ---------- Armazenamento ----------
  function load(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function loadList(key, valid) {
    const value = load(key, []);
    return Array.isArray(value) ? value.filter(valid) : [];
  }

  function save(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error("JARVIS: erro ao salvar dados.", error);
    }
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(KEYS.session);
      // a versão 12 salvava o ID sem aspas
      return raw ? raw.replace(/^"|"$/g, "") : null;
    } catch {
      return null;
    }
  }

  let history = loadList(KEYS.history, item =>
    item && ["user", "model"].includes(item.role) && typeof item.text === "string");
  let memories = loadList(KEYS.memory, item => typeof item === "string");
  let commands = loadList(KEYS.commands, item =>
    item && typeof item.trigger === "string" && typeof item.response === "string");
  const settings = {
    voice: true, autoSpeak: false, speechRate: 1, geminiVoice: "Charon",
    ...load(KEYS.settings, {})
  };

  let sessionId = loadSession();
  let busy = false;
  let installPrompt = null;
  let voices = [];

  // ---------- Utilidades e interface ----------
  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  function setStatus(message, connection) {
    setText("status", message);
    setText("systemState", message);
    setText("connectionState", connection);
  }

  function normalizar(texto) {
    return String(texto || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim(); // no final: "bom dia!" agora é igual a "bom dia"
  }

  function adicionarMensagem(role, text, origin) {
    const article = document.createElement("article");
    article.className = `message ${role === "user" ? "user-message" : "jarvis-message"}`;

    const heading = document.createElement("strong");
    heading.textContent = role === "user" ? "VOCÊ" : "JARVIS";

    const content = document.createElement("div");
    content.className = "message-content";
    content.style.whiteSpace = "pre-wrap";
    content.textContent = String(text);

    article.append(heading, content);

    if (origin) {
      const info = document.createElement("small");
      info.textContent = origin;
      article.appendChild(info);
    }

    messages.appendChild(article);
    messages.scrollTop = messages.scrollHeight;
    return article;
  }

  function registrar(pergunta, resposta) {
    history.push({ role: "user", text: pergunta }, { role: "model", text: resposta });
    history = history.slice(-120);
    save(KEYS.history, history);
  }

  function restaurarHistorico() {
    messages.innerHTML = "";
    history.slice(-60).forEach(item => adicionarMensagem(item.role, item.text));
    if (!history.length) {
      adicionarMensagem("model",
        'Olá! JARVIS pronto. Diga "ajuda" para ver os comandos.');
    }
  }

  // ---------- Memória ----------
  const SENSIVEL = /\b(senha|password|token|chave|api key|cpf|rg|cartao)\b/;

  function adicionarMemoria(texto) {
    const value = texto.trim();
    const norm = normalizar(value);
    if (!norm || value.length > 500 || SENSIVEL.test(norm)) return;
    if (memories.some(item => normalizar(item) === norm)) return;

    memories = [...memories, value].slice(-150);
    save(KEYS.memory, memories);
    atualizarPainel();
  }

  function aprenderComMensagem(texto) {
    const regras = [
      [/(?:meu nome é|me chamo)\s+([^,.!?\n]+)/i, "Nome informado: "],
      [/(?:eu prefiro|minha preferência é)\s+([^.!?\n]+)/i, "Preferência: "],
      [/(?:lembre-se de que|lembre-se que|lembre-se de|lembre que|guarde que)\s+([^.!?\n]+)/i, "Informação importante: "],
      [/(?:meu projeto é|estou desenvolvendo)\s+([^.!?\n]+)/i, "Projeto: "]
    ];

    // não aprende com perguntas nem guarda frases com dados sensíveis
    if (texto.trim().endsWith("?") || SENSIVEL.test(normalizar(texto))) return;

    for (const [regex, prefixo] of regras) {
      const match = texto.match(regex);
      if (!match) continue;
      // um novo nome substitui o antigo
      if (prefixo === "Nome informado: ") {
        memories = memories.filter(item => !item.startsWith(prefixo));
      }
      adicionarMemoria(prefixo + match[1]);
    }
  }

  function recuperarMemorias(texto) {
    const palavras = normalizar(texto).split(" ").filter(word => word.length > 2);
    const relevantes = memories.filter(memory => {
      const termos = normalizar(memory).split(" ");
      return palavras.some(word => termos.includes(word));
    });
    const nome = memories.filter(item => item.startsWith("Nome informado: "));
    return [...new Set([...nome, ...relevantes.slice(-6), ...memories.slice(-5)])];
  }

  function atualizarPainel() {
    setText("memoryState", `${memories.length} memórias`);
    setText("commandCount", String(commands.length));
  }

  // ---------- Comandos ----------
  function executarComando(texto) {
    const frase = normalizar(texto);

    if (frase === "ajuda") {
      return 'Comandos: "minhas memórias", "esquecer memória 2", "apagar memórias".';
    }
    if (frase === "minhas memorias") {
      return memories.length
        ? memories.map((item, i) => `${i + 1}. ${item}`).join("\n")
        : "Não há memórias salvas.";
    }
    const esquecer = frase.match(/^esquecer memoria (\d+)$/);
    if (esquecer) {
      const index = Number(esquecer[1]) - 1;
      if (!memories[index]) return "Não existe memória com esse número.";
      memories.splice(index, 1);
      save(KEYS.memory, memories);
      atualizarPainel();
      return "Memória apagada. Ela ainda pode aparecer no histórico da conversa.";
    }
    if (frase === "apagar memorias") {
      if (!confirm("Apagar todas as memórias?")) return "Nada foi apagado.";
      memories = [];
      save(KEYS.memory, memories);
      atualizarPainel();
      return "Todas as memórias foram apagadas.";
    }

    return commands.find(item => normalizar(item.trigger) === frase)?.response ?? null;
  }

  function renderizarComandos() {
    atualizarPainel();
    const list = $("commandList");
    if (!list) return;
    list.innerHTML = "";

    commands.forEach((command, index) => {
      const item = document.createElement("div");
      item.className = "command-item";

      const description = document.createElement("span");
      description.textContent = `"${command.trigger}" → "${command.response}"`;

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
  }

  function configurarComandos() {
    $("saveCommand")?.addEventListener("click", () => {
      const triggerField = $("commandTrigger");
      const responseField = $("commandResponse");
      const trigger = triggerField?.value.trim();
      const response = responseField?.value.trim();

      if (!trigger || !response || !normalizar(trigger)) {
        alert("Preencha o comando e a resposta.");
        return;
      }

      const existing = commands.find(item => normalizar(item.trigger) === normalizar(trigger));
      if (existing) existing.response = response;
      else commands = [...commands, { id: Date.now(), trigger, response }].slice(-100);

      save(KEYS.commands, commands);
      triggerField.value = "";
      responseField.value = "";
      renderizarComandos();
    });
  }

  // ---------- Voz ----------
  const temFala = "speechSynthesis" in window;

  function carregarVozes() {
    if (!temFala) return;
    voices = speechSynthesis.getVoices();
    setTimeout(preencherVozes, 0); // espera as configurações serem criadas
  }

  const vozesEmPortugues = () =>
    voices.filter(v => v.lang.toLowerCase().startsWith("pt"));

  const vozMasculina = () =>
    vozesEmPortugues().find(v => /antonio|daniel|ricardo|felipe/i.test(v.name));

  function preencherVozes() {
    const container = $("jarvisSettings");
    if (!container) return;

    let select = $("voiceSelect");
    if (!select) {
      const label = document.createElement("label");
      select = document.createElement("select");
      select.id = "voiceSelect";
      select.style.cssText =
        "width:100%;margin-top:8px;padding:8px;background:#061426;color:#e8f8ff";
      select.addEventListener("change", () => {
        settings.voiceName = select.value;
        save(KEYS.settings, settings);
        falarNavegador("Olá, eu sou o JARVIS. Esta é a voz reserva.");
      });
      label.append("Voz reserva (navegador)", select);
      container.appendChild(label);
    }

    select.replaceChildren(
      new Option("Automática (mais grave)", ""),
      ...vozesEmPortugues().map(v => new Option(v.name, v.name))
    );
    select.value = settings.voiceName || "";
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }

  // voz do navegador: usada só se a do Gemini falhar
  function falarNavegador(texto) {
    if (!settings.voice || !temFala || !texto) return;
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(String(texto).replace(/[*_#`]/g, ""));
    utterance.lang = "pt-BR";
    utterance.rate = Math.min(2, Math.max(0.5, Number(settings.speechRate) || 1));

    const escolhida = voices.find(v => v.name === settings.voiceName);
    const voice = escolhida || vozMasculina() || vozesEmPortugues()[0];
    if (voice) utterance.voice = voice;
    utterance.pitch = escolhida || vozMasculina() ? 1 : 0.6;

    speechSynthesis.speak(utterance);
  }

  let audioCtx = null;
  let fonte = null;
  let pedidoVoz = 0;

  function liberarAudio() {
    audioCtx ||= new AudioContext();
    audioCtx.resume();
  }
  document.addEventListener("pointerdown", liberarAudio);
  document.addEventListener("keydown", liberarAudio);

  function pararVoz() {
    pedidoVoz++;
    fonte?.stop();
    fonte = null;
    if (temFala) speechSynthesis.cancel();
  }

  // voz principal: Gemini
  async function falar(texto) {
    if (!settings.voice || !texto) return;
    pararVoz();
    const atual = pedidoVoz;

    try {
      liberarAudio();
      const resposta = await fetch(`${API}/voz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto: String(texto).replace(/[*_#`]/g, ""),
          voz: settings.geminiVoice
        })
      });
      if (!resposta.ok) throw new Error(`Erro ${resposta.status}`);

      const audio = await audioCtx.decodeAudioData(await resposta.arrayBuffer());
      if (atual !== pedidoVoz) return;

      fonte = audioCtx.createBufferSource();
      fonte.buffer = audio;
      fonte.connect(audioCtx.destination);
      fonte.start();
      setText("voiceState", `Gemini: ${settings.geminiVoice}`);
    } catch (error) {
      console.warn("JARVIS: usando a voz do navegador.", error);
      if (atual !== pedidoVoz) return;
      setText("voiceState", `Voz reserva (${error.message})`);
      falarNavegador(texto);
    }
  }

  function configurarReconhecimento() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition || !mic) {
      setText("voiceState", "Voz indisponível");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "pt-BR";
    let erro = "";

    recognition.onstart = () => {
      erro = "";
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
      const textos = {
        "not-allowed": "Microfone bloqueado",
        "no-speech": "Não ouvi nada",
        network: "Voz sem conexão"
      };
      erro = textos[event.error] || "Erro de voz";
    };
    recognition.onend = () => {
      mic.classList.remove("listening");
      setText("voiceState", erro || "Voz disponível");
    };

    mic.addEventListener("click", () => {
      if (busy) return;
      pararVoz(); // evita o JARVIS ouvir a si mesmo
      try {
        recognition.start();
      } catch {
        recognition.stop(); // segundo clique para de ouvir
      }
    });

    setText("voiceState", "Voz disponível");
  }

  // ---------- Servidor ----------
  async function pedir(path, body, method = "POST") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(`${API}${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data) {
        throw new Error(data?.erro || `Erro do servidor (${response.status}).`);
      }
      return data;
    } catch (error) {
      if (error.name === "AbortError") throw new Error("O servidor demorou demais.");
      if (error instanceof TypeError) throw new Error("Sem conexão com o servidor.");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async function iniciarSessao() {
    try {
      const data = await pedir("/session");
      if (data.sessionId) {
        sessionId = data.sessionId;
        save(KEYS.session, sessionId);
      }
    } catch (error) {
      console.warn("JARVIS: sessão não iniciada.", error);
    }
  }

  async function verificarServidor() {
    try {
      const data = await pedir("/status", null, "GET");
      if (data.geminiConfigurado) setStatus(`JARVIS ${VERSION} operacional`, "Conectado");
      else setStatus("Gemini não configurado", "Gemini indisponível");
    } catch (error) {
      console.warn("JARVIS: diagnóstico indisponível.", error);
      setStatus("Servidor indisponível", "Desconectado");
    }
  }

  // ---------- Envio ----------
  function ocupado(valor) {
    busy = valor;
    input.disabled = valor;
    if (mic) mic.disabled = valor;
    const clear = $("clearHistory");
    if (clear) clear.disabled = valor;
  }

  async function enviarMensagem() {
    const message = input.value.trim();
    if (busy || !message) return;

    pararVoz();
    input.value = "";
    adicionarMensagem("user", message);

    const comando = executarComando(message);
    if (comando !== null) {
      adicionarMensagem("model", comando);
      // comandos de memória não vão para o histórico enviado ao Gemini
      const interno = /^(ajuda|minhas memorias|esquecer memoria \d+|apagar memorias)$/;
      if (!interno.test(normalizar(message))) registrar(message, comando);
      if (settings.autoSpeak) falar(comando);
      return;
    }

    ocupado(true);
    aprenderComMensagem(message);

    const typing = adicionarMensagem("model", "Processando sua solicitação...");
    typing.classList.add("typing");

    try {
      // o contexto sempre começa por uma mensagem do usuário
      const contexto = history.slice(-20);
      while (contexto.length && contexto[0].role !== "user") contexto.shift();

      const data = await pedir("/chat", {
        message,
        history: contexto,
        memory: recuperarMemorias(message),
        sessionId
      });
      if (!data.sucesso) throw new Error(data.erro || "O servidor não respondeu.");

      const answer = data.resposta || "Não recebi uma resposta do Gemini.";
      typing.remove();
      adicionarMensagem("model", answer,
        data.origem === "gemini" ? `Gemini • ${data.modelo || "IA"}` : "Resposta local");
      registrar(message, answer);
      setStatus("Sistemas operacionais", "Conectado");
      if (settings.autoSpeak) falar(answer);
    } catch (error) {
      console.error("JARVIS:", error);
      typing.remove();
      adicionarMensagem("model", `Não consegui concluir: ${error.message}`);
      input.value = message; // devolve o texto para tentar de novo
      setStatus("Erro de comunicação", navigator.onLine ? "Instável" : "Desconectado");
    } finally {
      ocupado(false);
      input.focus();
    }
  }

  // ---------- Histórico e configurações ----------
  $("clearHistory")?.addEventListener("click", async () => {
    if (busy || !confirm("Deseja apagar o histórico de conversas?")) return;

    pararVoz();
    history = [];
    save(KEYS.history, history);
    restaurarHistorico();

    ocupado(true);
    try {
      if (sessionId) await pedir("/clear", { sessionId });
    } catch (error) {
      console.warn("JARVIS: não foi possível limpar a sessão.", error);
    }
    sessionId = null;
    save(KEYS.session, null);
    await iniciarSessao();
    ocupado(false);
  });

  function criarConfiguracao() {
    const container = $("jarvisSettings");
    if (!container) return;
    container.innerHTML = "";

    [["Responder por voz automaticamente", "autoSpeak"],
     ["Habilitar síntese de voz", "voice"]].forEach(([texto, propriedade]) => {
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(settings[propriedade]);
      checkbox.addEventListener("change", () => {
        settings[propriedade] = checkbox.checked;
        save(KEYS.settings, settings);
        if (propriedade === "voice" && !checkbox.checked) pararVoz();
      });
      label.append(`${texto} `, checkbox);
      container.appendChild(label);
    });

    // seletor da voz do Gemini
    const vozLabel = document.createElement("label");
    const vozSelect = document.createElement("select");
    vozSelect.style.cssText =
      "width:100%;margin-top:8px;padding:8px;background:#061426;color:#e8f8ff";
    VOZES_GEMINI.forEach(([valor, nome]) => vozSelect.add(new Option(nome, valor)));
    vozSelect.value = settings.geminiVoice;
    vozSelect.addEventListener("change", () => {
      settings.geminiVoice = vozSelect.value;
      save(KEYS.settings, settings);
      falar("Olá, eu sou o JARVIS. O que achou desta voz?");
    });
    vozLabel.append("Voz do Gemini", vozSelect);
    container.appendChild(vozLabel);

    const label = document.createElement("label");
    const rate = document.createElement("input");
    const value = document.createElement("span");
    Object.assign(rate, { type: "range", min: "0.5", max: "2", step: "0.1" });
    rate.value = String(settings.speechRate);
    value.textContent = `${rate.value}x`;
    rate.addEventListener("input", () => {
      settings.speechRate = Number(rate.value);
      value.textContent = `${rate.value}x`;
      save(KEYS.settings, settings);
    });
    label.append("Velocidade da voz reserva ", rate, value);
    container.appendChild(label);
  }

  // ---------- PWA ----------
  const installButton = $("installButton");

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    if (installButton) installButton.hidden = false;
  });
  installButton?.addEventListener("click", async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    if (installButton) installButton.hidden = true;
  });

  if ("serviceWorker" in navigator) {
    const registrarSW = () => navigator.serviceWorker.register("/sw.js")
      .catch(error => console.warn("JARVIS: Service Worker:", error));
    if (document.readyState === "complete") registrarSW();
    else window.addEventListener("load", registrarSW);
  }

  // ---------- Inicialização ----------
  function atualizarRelogio() {
    const now = new Date();
    setText("clock", now.toLocaleTimeString("pt-BR"));
    setText("date", now.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }));
  }

  window.addEventListener("online", verificarServidor);
  window.addEventListener("offline", () => setStatus("Sem conexão", "Desconectado"));

  form.addEventListener("submit", event => {
    event.preventDefault();
    enviarMensagem();
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") input.value = "";
  });

  atualizarRelogio();
  setInterval(atualizarRelogio, 1000);
  carregarVozes();
  if (temFala) speechSynthesis.onvoiceschanged = carregarVozes;
  restaurarHistorico();
  renderizarComandos();
  configurarComandos();
  configurarReconhecimento();
  criarConfiguracao();
  verificarServidor();
  if (!sessionId) iniciarSessao();

  console.log(`JARVIS ${VERSION} iniciado.`);
})();
