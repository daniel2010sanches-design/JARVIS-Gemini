
import express from "express";
import path from "path";

const app = express();
const root = process.cwd();

app.use(express.json({ limit: "32kb" }));

// Disponibiliza somente os arquivos públicos do JARVIS.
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

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(503).json({
        error: "Gemini ainda não configurado no servidor."
      });
    }

    const history = Array.isArray(req.body?.history)
      ? req.body.history.slice(-12)
      : [];

    if (!history.length) {
      return res.status(400).json({
        error: "Mensagem não encontrada."
      });
    }

    const contents = history.map(item => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: String(item.text || "").slice(0, 4000) }]
    }));

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{
              text: "Você é JARVIS, um assistente virtual educado e prestativo. Responda em português do Brasil. Seja transparente sobre suas limitações."
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 700
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: "O Gemini não conseguiu processar a solicitação."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "O Gemini não retornou uma resposta."
      });
    }

    res.json({ reply });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Erro interno do servidor."
    });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`JARVIS iniciado na porta ${port}`);
});
