import { demoMode } from "./connectors/config.server";
import { generateText } from "./ai.server";

const SYSTEM = "You are an SDR at HERE. Draft a short, friendly plain-text reply (under 110 words) to the prospect's email. Answer what they asked if you can; for pricing, offer a short call to walk through options. End with one clear next step. No subject line and no bracketed placeholders.";

/** Draft a short reply to a prospect's email. Never sends anything. */
export async function draftReply(input: { from: string; subject: string; snippet: string }): Promise<string> {
  if (demoMode()) return "Hi Maya,\n\nThanks for joining the demo. I’d be happy to walk through pricing for 50 users and tailor the options to your team’s rollout plans.\n\nWould a 20-minute call on Tuesday or Wednesday work for you?\n\nBest,\nAlex";
  return generateText(SYSTEM, `From: ${input.from}\nSubject: ${input.subject}\n\n${input.snippet}`);
}
