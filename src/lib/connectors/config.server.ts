// Shared connector configuration. Demo mode is the default so every screen works
// immediately. Set CONNECTOR_MODE=live and fill the variables in .env.example.
export const demoMode = () => (process.env["CONNECTOR_MODE"] ?? "demo").toLowerCase() !== "live";

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured. See CONNECTORS.md.`);
  return value;
}

export async function responseJson<T>(res: Response, label: string): Promise<T> {
  const text = await res.text();
  if (!res.ok) {
    console.error(`${label} failed [${res.status}]: ${text.slice(0, 500)}`);
    throw new Error(`${label} request failed [${res.status}]`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

export const basicAuth = (username: string, password: string) =>
  `Basic ${btoa(`${username}:${password}`)}`;
