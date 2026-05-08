// Vercel serverless function — POST /api/ask
// Forwards a prompt + data context to Anthropic's Claude API.
// Keeps your ANTHROPIC_API_KEY secret on the server.
//
// Optional auth: set SHARED_PASSWORD env var to require a password.
// Requests must include `Authorization: Bearer <password>` header.

import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Cap context size to avoid runaway costs
const MAX_DATA_CHARS = 200000; // ~50K tokens

export default async function handler(req, res) {
  // CORS — keep it open for now (your team's URL will hit /api/ask same-origin)
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  // Optional shared password gate
  const required = process.env.SHARED_PASSWORD;
  if (required) {
    const auth = req.headers.authorization || "";
    const provided = auth.replace(/^Bearer\s+/i, "").trim();
    if (provided !== required) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
  }

  // Validate API key is configured
  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(500).json({
      error: "Server misconfiguration: ANTHROPIC_API_KEY not set in environment",
    });
    return;
  }

  // Parse body
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (e) {
      res.status(400).json({ error: "Invalid JSON body" });
      return;
    }
  }
  const { prompt, data } = body || {};
  if (!prompt || typeof prompt !== "string") {
    res.status(400).json({ error: "Missing or invalid 'prompt' (must be a string)" });
    return;
  }

  // Compose user message: prompt + serialized data context
  let dataString = "";
  if (data) {
    try {
      dataString = JSON.stringify(data);
    } catch (e) {
      res.status(400).json({ error: "Invalid 'data' — must be JSON-serializable" });
      return;
    }
    if (dataString.length > MAX_DATA_CHARS) {
      // Truncate gracefully — just enough is better than refusing
      dataString = dataString.substring(0, MAX_DATA_CHARS) + "\n[…data truncated for cost control]";
    }
  }

  const userMessage = dataString
    ? `${prompt}\n\nDATA CONTEXT (JSON):\n${dataString}`
    : prompt;

  try {
    const message = await client.messages.create({
      model: process.env.CLAUDE_MODEL || "claude-sonnet-4-5",
      max_tokens: parseInt(process.env.MAX_TOKENS || "1024", 10),
      messages: [{ role: "user", content: userMessage }],
    });

    // Extract text from content blocks
    const text = (message.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n");

    res.status(200).json({
      text,
      model: message.model,
      stop_reason: message.stop_reason,
      usage: message.usage,
    });
  } catch (e) {
    console.error("Claude API error:", e);
    res.status(500).json({
      error: e.message || "Unknown error calling Claude API",
      type: e.name || "Error",
    });
  }
}
