import { demoMode } from "./connectors/config.server";
import { generateText } from "./ai.server";

const SYSTEM = "You brief an enterprise salesperson before they engage a client. Output at most 5 lines, one fact per line, no bullets, no numbering, no preamble. Each line under 14 words, numbers first, name the person or deal. Only state facts present in the input. Prioritise risk, deadlines, money, open asks and next steps.";

export async function writeBrief(facts: string): Promise<string> {
  if (demoMode()) return [
    "$730,000 in Acme Cloud open pipeline across two opportunities.",
    "Acme platform renewal is at risk after 45 days without activity.",
    "Elena Rodriguez has 8 email opens and 3 tracked-link clicks.",
    "Security review is the next confirmed Acme milestone.",
    "PROD-184 workspace permissions work is currently in progress.",
  ].join("\n");
  return generateText(SYSTEM, facts);
}
