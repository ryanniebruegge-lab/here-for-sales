export type SourceId = "salesforce" | "slack" | "hubspot" | "jira" | "zendesk" | "gong";
export const SOURCES: Record<SourceId, { name: string; tone: string }> = {
  salesforce: { name: "Salesforce", tone: "sf" },
  slack: { name: "Slack", tone: "slack" },
  hubspot: { name: "HubSpot", tone: "hubspot" },
  jira: { name: "Jira", tone: "jira" },
  zendesk: { name: "Zendesk", tone: "zendesk" },
  gong: { name: "Gong", tone: "gong" },
};
