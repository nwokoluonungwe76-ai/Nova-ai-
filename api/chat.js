export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const { message, previousInteractionId } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Message is required."
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing in Vercel."
      });
    }

    const body = {
      model: "gemini-3.8-flash",
      input: message,
      store: true
    };

    /*
      Continue the same conversation when Nova
      has a previous interaction ID.
    */

    if (
      previousInteractionId &&
      typeof previousInteractionId === "string"
    ) {
      body.previous_interaction_id =
        previousInteractionId;
    }

    console.log(
      "Nova request:",
      previousInteractionId
        ? "continuing conversation"
        : "new conversation"
    );

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },

        body: JSON.stringify(body)
      }
    );

    let data;

    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }

    /*
      Do NOT hide the Gemini error.
      Return the actual error message so we
      can diagnose the problem.
    */

    if (!response.ok) {
      console.error(
        "Gemini API error:",
        response.status,
        data
      );

      return res.status(500).json({
        error: "Gemini API error.",
        details:
          data?.error?.message ||
          data?.message ||
          "Unknown Gemini API error.",
        status: response.status
      });
    }

    /*
      Get Nova's response.
    */

    let reply = data.output_text || "";

    /*
      Fallback for structured responses.
    */

    if (!reply && Array.isArray(data.steps)) {
      reply = data.steps
        .filter(
          step => step.type === "model_output"
        )
        .flatMap(
          step => step.content || []
        )
        .filter(
          content => content.type === "text"
        )
        .map(
          content => content.text
        )
        .filter(Boolean)
        .join("\n");
    }

    if (!reply) {
      reply = "I couldn't generate a response.";
    }

    /*
      Return the new interaction ID.
      The frontend will save this ID and use
      it for the next message.
    */

    return res.status(200).json({
      reply: reply,
      interactionId: data.id || null
    });

  } catch (error) {
    console.error(
      "Nova server error:",
      error
    );

    return res.status(500).json({
      error: "Nova server error.",
      details:
        error?.message ||
        "Unknown server error."
    });
  }
  }
