export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const { message } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Message is required."
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing."
      });
    }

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
          input: message
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);

      return res.status(500).json({
        error: "Gemini API error.",
        details:
          data?.error?.message ||
          "Unknown Gemini API error."
      });
    }

    let reply = data.output_text || "";

    if (!reply && Array.isArray(data.steps)) {
      reply = data.steps
        .filter(step => step.type === "model_output")
        .flatMap(step => step.content || [])
        .filter(content => content.type === "text")
        .map(content => content.text)
        .filter(Boolean)
        .join("\n");
    }

    if (!reply) {
      reply = "I couldn't generate a response.";
    }

    return res.status(200).json({
      reply
    });

  } catch (error) {
    console.error("Nova server error:", error);

    return res.status(500).json({
      error: "Nova server error.",
      details: error?.message || "Unknown error."
    });
  }
      }
