// CONNECTOR: any OpenAI-compatible chat-completions API (OpenAI, Anthropic via a
// compatible proxy, Azure, or your target platform's AI connector).
import { demoMode, requiredEnv, responseJson } from "./connectors/config.server";

export async function generateText(system: string, prompt: string): Promise<string> {
  if (demoMode()) throw new Error("Demo AI is handled by the caller");
  const base = (process.env["AI_BASE_URL"] ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${requiredEnv("AI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env["AI_MODEL"] ?? "gpt-4.1-mini",
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      temperature: 0.2,
    }),
  });
  const json = await responseJson<{ choices?: { message?: { content?: string } }[] }>(res, "AI");
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("AI returned an empty response");
  return text;
}
