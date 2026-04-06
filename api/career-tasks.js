import fetch from "node-fetch-native";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { selectedTasks } = req.body;

  const tasksList = [
    "Analyzing data and finding patterns", "Writing and editing content",
    "Creating visual designs", "Teaching or explaining concepts",
    "Building or fixing things", "Organizing events or projects",
    "Solving technical problems", "Helping people with their problems",
    "Conducting research", "Public speaking or presentations",
    "Managing teams or people", "Creating social media content",
    "Coding or programming", "Drawing or illustrating",
    "Planning strategies", "Customer service interactions",
    "Financial analysis or budgeting", "Video editing or production",
    "Marketing and promotion", "Scientific experiments",
    "Writing reports or documentation", "Negotiating deals",
    "Cooking or food preparation", "Graphic design work",
    "Database management", "Counseling or mentoring",
    "Event photography", "Network administration",
    "Creative writing", "Sales and persuasion",
    "Quality testing", "Interior decorating",
    "Music composition", "Legal research",
    "Project coordination", "Translation work",
    "SEO optimization", "Physical fitness training",
    "Environmental conservation", "Medical care activities",
    "Fashion styling", "Architecture planning",
    "Animation creation", "Supply chain logistics",
    "User experience testing"
  ];

  const selected = selectedTasks.map(i => tasksList[i]);

  const prompt = `
You must output ONLY valid JSON in this exact structure:

{
  "careers": [
    {
      "title": "",
      "whyFit": "",
      "scopeIndia": "",
      "scopeAbroad": "",
      "futureGrowth": "",
      "similarCareers": ["a","b","c"]
    }
  ]
}

User-selected tasks:
${JSON.stringify(selected, null, 2)}

Rules:
- No markdown.
- No explanation.
- No text outside JSON.
- ALWAYS return an array of 5 careers.
`;

try {
  const aiRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:3000",
      "X-Title": "Career Guidance App"
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b:free",
      messages: [
        {
          role: "system",
          content: "You are a strict JSON generator. Output ONLY valid JSON. No markdown, no explanation."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.3
    })
  });

  const raw = await aiRes.json();
  console.log("OPENROUTER RAW:", raw);

  const content = raw?.choices?.[0]?.message?.content;

  if (!content) {
    return res.status(500).json({
      error: "EMPTY_AI_RESPONSE",
      raw
    });
  }

  // 🔒 HARD CLEAN
  const cleaned = content
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  // 🔒 HARD PARSE (no silent fail)
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    console.error("INVALID JSON FROM AI:", cleaned);

    return res.status(500).json({
      error: "INVALID_JSON_FROM_AI",
      raw: cleaned
    });
  }

  // 🔒 HARD STRUCTURE CHECK
  if (
    !parsed.careers ||
    !Array.isArray(parsed.careers) ||
    parsed.careers.length !== 5
  ) {
    return res.status(500).json({
      error: "INVALID_STRUCTURE",
      raw: parsed
    });
  }

  return res.status(200).json(parsed);

} catch (error) {
  console.error("OPENROUTER ERROR:", error);
  return res.status(500).json({ error: "AI_ERROR" });
}
}
