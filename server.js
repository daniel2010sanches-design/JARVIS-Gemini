import express from "express";

const app = express();
app.use(express.json({ limit: "32kb" }));
app.use(express.static("public"));

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(503).json({ error: "O administrador ainda não configurou a chave Gemini no servidor." });

    const message = String(req.body?.message || "").trim();
    if (!message || message.length > 4000) return res.status(400).json({ error: "Mensagem vazia ou muito longa." });

    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-12) : [];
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
            parts: [{ text: "Você é JARVIS, um assistente virtual educado, objetivo e prestativo. Responda em português do Brasil. Seja transparente sobre limites e não afirme que realizou ações no aparelho se não realizou." }]
          },
          contents: contents.length ? contents : [{ role: "user", parts: [{ text: message }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 700 }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini API status:", response.status);
      return res.status(502).json({ error: "O serviço Gemini retornou um erro. Verifique o modelo, a chave e os limites da API." });
    }
    const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!reply) return res.status(502).json({ error: "O Gemini não retornou uma resposta de texto." });
    res.json({ reply });
  } catch (error) {
    console.error("Erro interno:", error.message);
    res.status(500).json({ error: "Erro interno ao processar a mensagem." });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`JARVIS disponível na porta ${port}`));