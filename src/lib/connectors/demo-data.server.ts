// Fictional demo records. Replace these adapters with live connectors; never put
// production credentials or customer records in this file.
const now = Date.now();
const iso = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
const day = (days: number) => iso(days * 24).slice(0, 10);

export const demoAccounts = [
  { Id: "001000000000001AAA", Name: "Acme Cloud", Industry: "Software", Website: "https://acme.example", BillingCity: "New York", BillingCountry: "USA", NumberOfEmployees: 2400, Type: "Customer", OwnerId: "005000000000001AAA", Owner: { Name: "Jordan Lee" }, LastActivityDate: day(-2) },
  { Id: "001000000000002AAA", Name: "Northwind Labs", Industry: "Financial Services", Website: "https://northwind.example", BillingCity: "London", BillingCountry: "UK", NumberOfEmployees: 850, Type: "Prospect", OwnerId: "005000000000002AAA", Owner: { Name: "Sam Rivera" }, LastActivityDate: day(-1) },
];

export const demoOpportunities = [
  { Id: "006000000000001AAA", Name: "Acme workspace expansion", Amount: 250000, StageName: "Negotiation", CloseDate: day(10), LastActivityDate: day(-2), Probability: 70, ForecastCategoryName: "Commit", PushCount: 0, IsClosed: false, IsWon: false, Owner: { Name: "Jordan Lee" }, AccountId: "001000000000001AAA", Account: { Name: "Acme Cloud" }, OpportunityContactRoles: { records: [{ Id: "00K000000000001AAA" }, { Id: "00K000000000002AAA" }] } },
  { Id: "006000000000002AAA", Name: "Acme platform renewal", Amount: 480000, StageName: "Proposal", CloseDate: day(25), LastActivityDate: day(-45), Probability: 45, ForecastCategoryName: "Best Case", PushCount: 3, IsClosed: false, IsWon: false, Owner: { Name: "Jordan Lee" }, AccountId: "001000000000001AAA", Account: { Name: "Acme Cloud" }, OpportunityContactRoles: { records: [{ Id: "00K000000000003AAA" }] } },
  { Id: "006000000000003AAA", Name: "Northwind developer rollout", Amount: 180000, StageName: "Qualification", CloseDate: day(5), LastActivityDate: day(-1), Probability: 25, ForecastCategoryName: "Pipeline", PushCount: 0, IsClosed: false, IsWon: false, Owner: { Name: "Sam Rivera" }, AccountId: "001000000000002AAA", Account: { Name: "Northwind Labs" }, OpportunityContactRoles: { records: [] } },
  { Id: "006000000000004AAA", Name: "Acme Runtime subscription", Amount: 90000, StageName: "Closed Won", CloseDate: day(-90), LastActivityDate: day(-90), Probability: 100, ForecastCategoryName: "Closed", PushCount: 0, IsClosed: true, IsWon: true, Owner: { Name: "Jordan Lee" }, AccountId: "001000000000001AAA", Account: { Name: "Acme Cloud" }, OpportunityContactRoles: { records: [] } },
];

export const demoLeads = [
  { Id: "00Q000000000001AAA", Name: "Maya Chen", FirstName: "Maya", LastName: "Chen", Title: "VP Engineering", Company: "BrightPath Systems", Email: "maya@brightpath.example", Phone: "+1 212 555 0138", MobilePhone: null, Industry: "Technology", NumberOfEmployees: 620, Website: "https://brightpath.example", Status: "New", LeadSource: "Demo Request", CreatedDate: iso(-6), LastActivityDate: null, IsConverted: false, Owner: { Name: "Alex Morgan", Manager: { Name: "Jordan Lee" } }, Tasks: { records: [] } },
  { Id: "00Q000000000002AAA", Name: "Noah Williams", FirstName: "Noah", LastName: "Williams", Title: "Head of Platform", Company: "Helix Financial", Email: "noah@helix.example", Phone: "+44 20 5555 0184", MobilePhone: null, Industry: "Financial Services", NumberOfEmployees: 1100, Website: "https://helix.example", Status: "New", LeadSource: "Incoming Call", CreatedDate: iso(-30), LastActivityDate: null, IsConverted: false, Owner: { Name: "Alex Morgan", Manager: { Name: "Jordan Lee" } }, Tasks: { records: [] } },
  { Id: "00Q000000000003AAA", Name: "Priya Shah", FirstName: "Priya", LastName: "Shah", Title: "Product Director", Company: "Jupiter Health", Email: "priya@jupiter.example", Phone: "+1 312 555 0162", MobilePhone: null, Industry: "Healthcare", NumberOfEmployees: 430, Website: "https://jupiter.example", Status: "Working - Contacted", LeadSource: "Website Discovery Call Calendar", CreatedDate: iso(-48), LastActivityDate: day(-1), IsConverted: false, Owner: { Name: "Alex Morgan", Manager: { Name: "Jordan Lee" } }, Tasks: { records: [{ Id: "00T000000000009AAA", CreatedDate: iso(-46) }] } },
];

export const demoContacts = [
  { Id: "003000000000001AAA", Name: "Elena Rodriguez", Title: "CTO", Email: "elena@acme.example", Phone: "+1 646 555 0112", MobilePhone: null, LastActivityDate: day(-2), AccountId: "001000000000001AAA", Account: demoAccounts[0], Owner: { Name: "Jordan Lee" } },
  { Id: "003000000000002AAA", Name: "Marcus Green", Title: "Engineering Director", Email: "marcus@acme.example", Phone: "+1 646 555 0188", MobilePhone: null, LastActivityDate: day(-4), AccountId: "001000000000001AAA", Account: demoAccounts[0], Owner: { Name: "Jordan Lee" } },
  { Id: "003000000000003AAA", Name: "Sofia Patel", Title: "COO", Email: "sofia@northwind.example", Phone: "+44 20 5555 0101", MobilePhone: null, LastActivityDate: day(-1), AccountId: "001000000000002AAA", Account: demoAccounts[1], Owner: { Name: "Sam Rivera" } },
];

export const demoTasks = [
  { Id: "00T000000000001AAA", Subject: "Review expansion proposal", ActivityDate: day(-2), Status: "Completed", Owner: { Name: "Jordan Lee" }, WhoId: "003000000000001AAA", Who: { Name: "Elena Rodriguez" }, AccountId: "001000000000001AAA" },
  { Id: "00T000000000002AAA", Subject: "Confirm security review attendees", ActivityDate: day(-6), Status: "Completed", Owner: { Name: "Jordan Lee" }, WhoId: "003000000000002AAA", Who: { Name: "Marcus Green" }, AccountId: "001000000000001AAA" },
  { Id: "00T000000000003AAA", Subject: "Discovery call", ActivityDate: day(-1), Status: "Completed", Owner: { Name: "Sam Rivera" }, WhoId: "003000000000003AAA", Who: { Name: "Sofia Patel" }, AccountId: "001000000000002AAA" },
];

export const demoEvents = [
  { Id: "00U000000000001AAA", Subject: "Acme security review", StartDateTime: `${day(0)}T15:00:00.000Z`, EndDateTime: `${day(0)}T15:45:00.000Z`, Owner: { Name: "Jordan Lee" }, Who: { Name: "Elena Rodriguez" }, Account: { Id: "001000000000001AAA", Name: "Acme Cloud" } },
  { Id: "00U000000000002AAA", Subject: "Northwind discovery", StartDateTime: `${day(0)}T17:30:00.000Z`, EndDateTime: `${day(0)}T18:00:00.000Z`, Owner: { Name: "Sam Rivera" }, Who: { Name: "Sofia Patel" }, Account: { Id: "001000000000002AAA", Name: "Northwind Labs" } },
];

export const demoHubSpotContacts = [
  { id: "101", properties: { firstname: "Elena", lastname: "Rodriguez", email: "elena@acme.example", company: "Acme Cloud", jobtitle: "CTO", lifecyclestage: "customer", hs_email_open: 8, hs_email_click: 3, hs_email_last_open_date: iso(-2), hs_email_last_click_date: iso(-3), hs_email_last_email_name: "Workspace expansion guide", hs_analytics_last_url: "https://example.com/workspace-guide" }, url: "https://app.hubspot.com/contacts/123456/record/0-1/101" },
  { id: "102", properties: { firstname: "Marcus", lastname: "Green", email: "marcus@acme.example", company: "Acme Cloud", jobtitle: "Engineering Director", lifecyclestage: "opportunity", hs_email_open: 4, hs_email_click: 1, hs_email_last_open_date: iso(-7), hs_email_last_click_date: null, hs_email_last_email_name: "Technical checklist", hs_analytics_last_url: null }, url: "https://app.hubspot.com/contacts/123456/record/0-1/102" },
  { id: "103", properties: { firstname: "Sofia", lastname: "Patel", email: "sofia@northwind.example", company: "Northwind Labs", jobtitle: "COO", lifecyclestage: "lead", hs_email_open: 2, hs_email_click: 1, hs_email_last_open_date: iso(-12), hs_email_last_click_date: iso(-11), hs_email_last_email_name: "Developer workspace overview", hs_analytics_last_url: "https://example.com/overview" }, url: "https://app.hubspot.com/contacts/123456/record/0-1/103" },
  { id: "104", properties: { firstname: "Maya", lastname: "Chen", email: "maya@brightpath.example", company: "BrightPath Systems", jobtitle: "VP Engineering", lifecyclestage: "lead", hs_email_open: 5, hs_email_click: 2, hs_email_last_open_date: iso(-1), hs_email_last_click_date: iso(-4), hs_email_last_email_name: "Your demo follow-up", hs_analytics_last_url: "https://example.com/demo-recap" }, url: "https://app.hubspot.com/contacts/123456/record/0-1/104" },
];

export const demoSlackMessages = [
  { channel_name: "acme-poc", content: "Security review is confirmed for Thursday.", author_name: "Taylor Kim", is_author_bot: false, message_ts: String((now - 3_600_000) / 1000), channel_id: "C001", permalink: "https://slack.com/archives/C001/p1" },
  { channel_name: "acme-poc", content: "Procurement asked for the final order form next week.", author_name: "Morgan Reed", is_author_bot: false, message_ts: String((now - 86_400_000) / 1000), channel_id: "C001", permalink: "https://slack.com/archives/C001/p2" },
  { channel_name: "northwind-sales", content: "Northwind wants a developer workflow demo.", author_name: "Sam Rivera", is_author_bot: false, message_ts: String((now - 172_800_000) / 1000), channel_id: "C002", permalink: "https://slack.com/archives/C002/p1" },
];

export const demoJiraIssues = [
  { key: "PROD-184", fields: { summary: "Acme needs finer-grained workspace permissions", project: { name: "Product" }, status: { name: "In Progress", statusCategory: { key: "indeterminate" } }, issuetype: { name: "Story" }, updated: iso(-8), fixVersions: [{ name: "Spring release" }] } },
  { key: "PROD-171", fields: { summary: "Northwind requested audit log export", project: { name: "Product" }, status: { name: "To Do", statusCategory: { key: "new" } }, issuetype: { name: "Story" }, updated: iso(-30), fixVersions: [] } },
  { key: "PROD-152", fields: { summary: "Acme SSO setup improvements", project: { name: "Product" }, status: { name: "Done", statusCategory: { key: "done" } }, issuetype: { name: "Task" }, updated: iso(-96), fixVersions: [{ name: "Current release" }] } },
];

export const demoZendeskTickets = [
  { id: 4201, result_type: "ticket", subject: "Acme SSO certificate rotation", status: "open", priority: "high", requester_id: 71, created_at: iso(-72), updated_at: iso(-4), via: { source: { from: { name: "Elena Rodriguez" } } } },
  { id: 4192, result_type: "ticket", subject: "Acme workspace notification settings", status: "pending", priority: "normal", requester_id: 72, created_at: iso(-120), updated_at: iso(-24), via: { source: { from: { name: "Marcus Green" } } } },
  { id: 4180, result_type: "ticket", subject: "Northwind onboarding access", status: "new", priority: "normal", requester_id: 73, created_at: iso(-20), updated_at: iso(-6), via: { source: { from: { name: "Sofia Patel" } } } },
];

export const demoGongCalls = [
  { id: "gong-1", url: "https://app.gong.io/call?id=gong-1", title: "Acme Cloud expansion discovery", started: iso(-72), duration: 2460, scope: "External" },
  { id: "gong-2", url: "https://app.gong.io/call?id=gong-2", title: "Northwind Labs technical discovery", started: iso(-144), duration: 1800, scope: "External" },
];

export const demoProspects = [
  { email: "maya@brightpath.example", name: "Maya Chen", title: "VP Engineering", company: "BrightPath Systems", listName: "Today · Priority demo requests", url: "https://app.amplemarket.com/lead-lists/demo-today" },
  { email: "elena@acme.example", name: "Elena Rodriguez", title: "CTO", company: "Acme Cloud", listName: "Today · Priority demo requests", url: "https://app.amplemarket.com/lead-lists/demo-today" },
];
