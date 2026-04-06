import fetch from "node-fetch-native";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { formData } = req.body;

  const prompt = `...`; // keep your prompt as-is

  try {
    const aiRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Career Guidance App",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b:free",
        messages: [
          {
            role: "system",
            content:
              "You are a strict JSON generator. Output ONLY valid JSON. No markdown, no explanation.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
      }),
    });

    const result = await aiRes.json();
    console.log("OPENROUTER RAW:", result);

    const content = result?.choices?.[0]?.message?.content;

    if (!content) {
      return res.status(500).json({
        error: "EMPTY_AI_RESPONSE",
        raw: result,
      });
    }

    // 🔒 Clean markdown
    const cleaned = content
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    let parsed;

    // 🔒 Hard JSON parse
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return res.status(500).json({
        error: "INVALID_JSON",
        raw: cleaned,
      });
    }

    // ================== 🔥 STRICT SCHEMA VALIDATION ==================

    // 1. Top-level keys
    if (
      !parsed.visionYouSummary ||
      !parsed.careerPaths ||
      !parsed.roadmap
    ) {
      return res.status(500).json({
        error: "MISSING_TOP_LEVEL_KEYS",
        raw: parsed,
      });
    }

    // 2. careerPaths validation
    if (
      !Array.isArray(parsed.careerPaths) ||
      parsed.careerPaths.length === 0
    ) {
      return res.status(500).json({
        error: "INVALID_CAREER_PATHS",
        raw: parsed.careerPaths,
      });
    }

    // Ensure every item is OBJECT (not string)
    const validCareerObjects = parsed.careerPaths.every((c) =>
      c &&
      typeof c === "object" &&
      c.title &&
      c.whyFit &&
      c.scopeIndia &&
      c.scopeAbroad &&
      Array.isArray(c.challenges) &&
      Array.isArray(c.preparation)
    );

    if (!validCareerObjects) {
      return res.status(500).json({
        error: "INVALID_CAREER_OBJECTS",
        raw: parsed.careerPaths,
      });
    }

    // 3. roadmap validation
    if (
      !parsed.roadmap.sixMonths ||
      !parsed.roadmap.twelveMonths ||
      !parsed.roadmap.twentyFourMonths
    ) {
      return res.status(500).json({
        error: "INVALID_ROADMAP",
        raw: parsed.roadmap,
      });
    }

    // 4. vision summary validation (basic)
    if (
      !parsed.visionYouSummary.identity ||
      !parsed.visionYouSummary.skills ||
      !parsed.visionYouSummary.lifestyle
    ) {
      return res.status(500).json({
        error: "INVALID_VISION_SUMMARY",
        raw: parsed.visionYouSummary,
      });
    }

    // ================== ✅ SUCCESS ==================
    return res.status(200).json(parsed);

  } catch (error) {
    console.error("SERVER FAILURE:", error);
    return res.status(500).json({ error: "SERVER_FAILED" });
  }
}