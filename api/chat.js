
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is missing in Vercel."
      });
    }

    const { message, previousInteractionId } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "A message is required."
      });
    }

    const requestBody = {
      model: "gemini-3.8-flash",
      input: message.trim()
    };

    if (
      typeof previousInteractionId === "string" &&
      previousInteractionId.trim()
    ) {
      requestBody.previous_interaction_id =
        previousInteractionId;
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(requestBody)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);

      return res.status(response.status).json({
        error: "Gemini API request failed.",
        details: data?.error?.message || "Unknown Gemini error."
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

    if (!reply.trim()) {
      return res.status(502).json({
        error: "Gemini returned an empty response."
      });
    }

    return res.status(200).json({
      reply,
      interactionId: data.id || null
    });

  } catch (error) {
    console.error("NOVA server error:", error);

    return res.status(500).json({
      error: "NOVA server error.",
      details: error.message || "Unknown error."
    });
  }
}
