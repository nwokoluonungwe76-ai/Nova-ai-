export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is not configured in Vercel."
    });
  }

  try {
    const {
      message,
      previousInteractionId
    } = req.body || {};

    if (
      !message ||
      typeof message !== "string"
    ) {
      return res.status(400).json({
        error: "Message is required."
      });
    }

    const endpoint =
      "https://generativelanguage.googleapis.com/v1beta/interactions";


    async function createInteraction(interactionId = null) {

      const body = {
        model: "gemini-3.8-flash",
        input: message,
        store: true
      };

      /*
        Continue the existing conversation
        only when a valid-looking ID was supplied.
      */

      if (
        interactionId &&
        typeof interactionId === "string"
      ) {
        body.previous_interaction_id =
          interactionId;
      }


      const response = await fetch(
        endpoint,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },

          body: JSON.stringify(body)
        }
      );


      let data = {};

      try {
        data = await response.json();
      } catch (error) {
        data = {};
      }


      return {
        response,
        data
      };
    }


    /*
      First attempt:
      continue Nova's existing conversation.
    */

    let result =
      await createInteraction(
        previousInteractionId
      );


    /*
      If the saved interaction is invalid,
      expired, or otherwise rejected, start
      a completely new conversation.

      This is especially useful on the free tier,
      where stored interactions have limited retention.
    */

    if (
      !result.response.ok &&
      previousInteractionId
    ) {

      console.log(
        "Previous interaction failed. Retrying with a new conversation."
      );

      result =
        await createInteraction(null);
    }


    /*
      If it still failed, return useful debugging
      information to Vercel without exposing
      the API key.
    */

    if (!result.response.ok) {

      console.error(
        "Gemini API error:",
        result.response.status,
        result.data
      );


      const googleMessage =
        result.data?.error?.message ||
        result.data?.message ||
        "Gemini API request failed.";


      return res.status(502).json({
        error: "Gemini API error.",
        details: googleMessage,
        status: result.response.status
      });
    }


    const data = result.data;


    /*
      Get Nova's answer.

      output_text is the normal convenient
      response field. The fallback handles
      structured model_output steps too.
    */

    let reply =
      data.output_text || "";


    if (!reply && Array.isArray(data.steps)) {

      reply = data.steps
        .filter(
          step =>
            step.type === "model_output"
        )
        .flatMap(
          step => step.content || []
        )
        .filter(
          content =>
            content.type === "text"
        )
        .map(
          content => content.text
        )
        .filter(Boolean)
        .join("\n");
    }


    if (!reply) {
      reply =
        "I couldn't generate a response.";
    }


    /*
      Send the new interaction ID back
      to index.html.

      index.html stores this ID and sends it
      with the next message.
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
      error:
        "Nova could not get an AI response.",
      details:
        error?.message ||
        "Unknown server error."
    });
  }
  }
