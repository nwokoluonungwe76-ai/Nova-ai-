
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
        error: "Gemini API key is missing."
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
      input: message.trim(),
      stream: true
    };

    if (
      typeof previousInteractionId === "string" &&
      previousInteractionId.trim()
    ) {
      requestBody.previous_interaction_id =
        previousInteractionId.trim();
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

    if (!response.ok) {
      const errorData = await response.json();

      return res.status(response.status).json({
        error: "Gemini API request failed.",
        details: errorData?.error?.message || "Unknown error."
      });
    }

    res.status(200);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      res.write(decoder.decode(value, { stream: true }));
    }

    const remaining = decoder.decode();

    if (remaining) {
      res.write(remaining);
    }

    res.end();

  } catch (error) {
    console.error("NOVA server error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        error: "NOVA server error."
      });
    }

    res.end();
  }
}
