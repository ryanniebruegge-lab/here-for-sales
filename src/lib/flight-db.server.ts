// CONNECTOR: Flight Deck persistence. The demo repository is in-memory so the ZIP
// works without setup. Implement FlightRepository with your target platform's database;
// database/flight-schema.sql contains the portable PostgreSQL schema.
import type { FlightItem, Role } from "./flight";

export interface FlightNotification {
  id: string; item_id: string | null; role: Role | "any"; kind: string;
  title: string; body: string; read: boolean; created_at: string;
}
export interface OutboundLog {
  email: string; day: string; outcome: string; notes: string; handoff: boolean; sf_task_id: string | null;
}
export type NewFlightItem = Omit<FlightItem, "status" | "created_at">;
export type NewNotification = Omit<FlightNotification, "id" | "created_at" | "read">;

export interface FlightRepository {
  upsertItems(items: NewFlightItem[]): Promise<FlightItem[]>;
  listItems(role: Role): Promise<FlightItem[]>;
  listNotifications(role: Role): Promise<FlightNotification[]>;
  getItem(id: string): Promise<FlightItem | null>;
  updateItem(id: string, patch: Partial<FlightItem>): Promise<void>;
  addNotifications(notifications: NewNotification[]): Promise<void>;
  markNotificationRead(id: string): Promise<void>;
  existingItemIds(ids: string[]): Promise<Set<string>>;
  outboundEmails(day: string): Promise<string[]>;
  upsertOutbound(log: OutboundLog): Promise<void>;
}

class DemoFlightRepository implements FlightRepository {
  private items = new Map<string, FlightItem>();
  private notifications: FlightNotification[] = [];
  private outbound = new Map<string, OutboundLog>();

  async upsertItems(items: NewFlightItem[]) {
    const created: FlightItem[] = [];
    for (const input of items) {
      if (this.items.has(input.id)) continue;
      const item: FlightItem = { ...input, status: "open", created_at: new Date().toISOString() };
      this.items.set(item.id, item);
      created.push(item);
    }
    return created;
  }
  async listItems(role: Role) {
    return [...this.items.values()].filter((i) => i.status === "open" && (i.role === "any" || i.role === role)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100);
  }
  async listNotifications(role: Role) {
    return this.notifications.filter((n) => n.role === "any" || n.role === role).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 30);
  }
  async getItem(id: string) { return this.items.get(id) ?? null; }
  async updateItem(id: string, patch: Partial<FlightItem>) {
    const current = this.items.get(id);
    if (current) this.items.set(id, { ...current, ...patch, updated_at: new Date().toISOString() } as FlightItem);
  }
  async addNotifications(notifications: NewNotification[]) {
    this.notifications.push(...notifications.map((n) => ({ ...n, id: crypto.randomUUID(), read: false, created_at: new Date().toISOString() })));
  }
  async markNotificationRead(id: string) {
    const note = this.notifications.find((n) => n.id === id);
    if (note) note.read = true;
  }
  async existingItemIds(ids: string[]) { return new Set(ids.filter((id) => this.items.has(id))); }
  async outboundEmails(day: string) { return [...this.outbound.values()].filter((l) => l.day === day).map((l) => l.email); }
  async upsertOutbound(log: OutboundLog) { this.outbound.set(`${log.email.toLowerCase()}|${log.day}`, log); }
}

const demoRepository = new DemoFlightRepository();

export async function flightDb(): Promise<FlightRepository> {
  const adapter = process.env["FLIGHT_REPOSITORY"] ?? "demo";
  if (adapter === "demo") return demoRepository;
  // TARGET TOOL: return your database-backed FlightRepository implementation here.
  throw new Error("FLIGHT_REPOSITORY is not demo, but no custom repository is wired. See src/lib/flight-db.server.ts and CONNECTORS.md.");
}
