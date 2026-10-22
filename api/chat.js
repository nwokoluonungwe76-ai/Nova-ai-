
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const { message, history } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing in Vercel."
      });
    }

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Message is required."
      });
    }

    const contents = [];

    if (Array.isArray(history)) {
      for (const item of history.slice(-12)) {
        if (
          item &&
          (item.role === "user" || item.role === "model") &&
          typeof item.text === "string"
        ) {
          contents.push({
            role: item.role,
            parts: [{ text: item.text }]
          });
        }
      }
    }

    contents.push({
      role: "user",
      parts: [{
        text: message
      }]
    });

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          model: "gemini-3.8-flash",
          input: contents.map(item => ({
            role: item.role === "model" ? "assistant" : "user",
            content: item.parts.map(part => ({
              type: "text",
              text: part.text
            }))
          }))
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", data);

      return res.status(response.status).json({
        error: "Gemini API request failed.",
        details: data?.error?.message || "Check the Gemini API settings."
      });
    }

    const reply =
      data.output_text ||
      data.steps
        ?.filter(step => step.type === "model_output")
        .flatMap(step => step.content || [])
        .filter(part => part.type === "text")
        .map(part => part.text)
        .join("\n") ||
      "";

    if (!reply) {
      return res.status(502).json({
        error: "Gemini returned an empty reply."
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("Nova server error:", error);

    return res.status(500).json({
      error: "Nova server error.",
      details: error.message || "Unknown error."
    });
  }
            }
              
