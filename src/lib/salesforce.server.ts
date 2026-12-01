// CONNECTOR: Salesforce REST API. Live credentials and endpoint details: CONNECTORS.md.
import { demoMode, requiredEnv, responseJson } from "./connectors/config.server";
import { demoAccounts, demoContacts, demoEvents, demoLeads, demoOpportunities, demoTasks } from "./connectors/demo-data.server";

export const soqlString = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/[%_]/g, (m) => `\\${m}`);
const unescapeSoql = (s: string) => s.replace(/\\'/g, "'").replace(/\\\\/g, "\\");
const values = (soql: string) => [...soql.matchAll(/'((?:\\'|[^'])*)'/g)].map((m) => unescapeSoql(m[1] ?? ""));
const singleValue = (soql: string, field: string) => {
  const match = soql.match(new RegExp(`(?:^|\\s)${field}\\s*=\\s*'((?:\\\\'|[^'])*)'`));
  return match?.[1] ? unescapeSoql(match[1]) : null;
};

function accountRaw(id: string) { return demoAccounts.find((a) => a.Id === id); }
function contactRaw(c: (typeof demoContacts)[number]) { return { ...c, Account: c.Account ? accountRaw(c.Account.Id) : null }; }
function opportunityRaw(o: (typeof demoOpportunities)[number]) { return { ...o, Account: accountRaw(o.AccountId) ? { Name: accountRaw(o.AccountId)!.Name } : null }; }

/** Small SOQL fixture dispatcher used only in demo mode; live mode sends the original SOQL. */
function demoQuery<T>(soql: string): T[] {
  const q = soql.replace(/\s+/g, " ").trim();
  let object: string | undefined;
  let depth = 0;
  for (let i = 0; i < q.length; i++) {
    if (q[i] === "(") depth++;
    if (q[i] === ")") depth--;
    if (depth === 0 && q.slice(i, i + 4).toUpperCase() === "FROM") {
      object = q.slice(i).match(/^FROM\s+(\w+)/i)?.[1];
      break;
    }
  }
  const accountId = singleValue(q, "AccountId");
  const id = singleValue(q, "Id");
  const email = singleValue(q, "Email");
  const whoId = singleValue(q, "WhoId");
  let rows: any[] = [];
  if (object === "Account") {
    rows = demoAccounts.filter((a) => (!id || a.Id === id) && (!q.includes("Name LIKE") || values(q).some((v) => a.Name.toLowerCase().includes(v.replace(/[%\\]/g, "").toLowerCase()))));
  } else if (object === "Opportunity") {
    if (/SUM\(Amount\)/i.test(q)) {
      const won = demoOpportunities.filter((o) => o.IsWon && (!accountId || o.AccountId === accountId));
      return [{ s: won.reduce((sum, o) => sum + o.Amount, 0), c: won.length } as T];
    }
    rows = demoOpportunities.filter((o) => (!q.includes("IsClosed = false") || !o.IsClosed) && (!q.includes("IsWon = true") || o.IsWon) && (!accountId || o.AccountId === accountId)).map(opportunityRaw);
  } else if (object === "Lead") {
    const emailValues = values(q).map((v) => v.toLowerCase());
    rows = demoLeads.filter((l) => (!id || l.Id === id) && (!email || l.Email.toLowerCase() === email.toLowerCase()) && (!q.includes("Email IN") || emailValues.includes(l.Email.toLowerCase())));
  } else if (object === "Contact") {
    const emailValues = values(q).map((v) => v.toLowerCase());
    rows = demoContacts.filter((c) => (!id || c.Id === id) && (!email || c.Email.toLowerCase() === email.toLowerCase()) && (!accountId || c.AccountId === accountId) && (!q.includes("Email IN") || emailValues.includes(c.Email.toLowerCase()))).map(contactRaw);
  } else if (object === "Task") {
    rows = demoTasks.filter((t) => (!whoId || t.WhoId === whoId) && (!accountId || t.AccountId === accountId));
  } else if (object === "Event") {
    rows = demoEvents;
  }
  return rows as T[];
}

export async function sfQuery<T = any>(soql: string): Promise<T[]> {
  if (demoMode()) return demoQuery<T>(soql);
  const instance = requiredEnv("SALESFORCE_INSTANCE_URL").replace(/\/$/, "");
  const token = requiredEnv("SALESFORCE_ACCESS_TOKEN");
  const res = await fetch(`${instance}/services/data/v61.0/query?q=${encodeURIComponent(soql)}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  const json = await responseJson<{ records: T[] }>(res, "Salesforce query");
  return json.records ?? [];
}

async function sfWrite(method: "POST" | "PATCH", path: string, body: unknown): Promise<any> {
  if (demoMode()) {
    if (method === "POST" && path === "/sobjects/Task") {
      const input = body as Record<string, any>;
      const id = `00TDEMO${String(demoTasks.length + 1).padStart(9, "0")}AAA`.slice(0, 18);
      demoTasks.unshift({ Id: id, Subject: input["Subject"] ?? "Task", ActivityDate: input["ActivityDate"] ?? null, Status: input["Status"] ?? "Completed", Owner: { Name: "You" }, WhoId: input["WhoId"], Who: { Name: "Prospect" }, AccountId: demoContacts.find((c) => c.Id === input["WhoId"])?.AccountId ?? "" });
      return { id };
    }
    if (method === "PATCH" && path.startsWith("/sobjects/Lead/")) {
      const lead = demoLeads.find((l) => l.Id === path.split("/").pop());
      if (lead) Object.assign(lead, body);
      return {};
    }
    return { id: `DEMO${Date.now()}` };
  }
  const instance = requiredEnv("SALESFORCE_INSTANCE_URL").replace(/\/$/, "");
  const token = requiredEnv("SALESFORCE_ACCESS_TOKEN");
  const res = await fetch(`${instance}/services/data/v61.0${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  return responseJson(res, "Salesforce write");
}

export const sfCreate = (object: string, body: unknown) => sfWrite("POST", `/sobjects/${object}`, body) as Promise<{ id: string }>;
export const sfUpdate = (object: string, id: string, body: unknown) => sfWrite("PATCH", `/sobjects/${object}/${id}`, body);
export const salesforceConfigured = () => demoMode() || !!(process.env["SALESFORCE_INSTANCE_URL"] && process.env["SALESFORCE_ACCESS_TOKEN"]);
export const verifySalesforce = () => demoMode() ? Promise.resolve() : sfQuery("SELECT Id FROM Organization LIMIT 1").then(() => undefined);

