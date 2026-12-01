import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DealHealth } from "@/components/widgets/TeamCommand";
import type { Deal } from "@/lib/data.functions";

vi.mock("@/lib/data.functions", () => ({
  getPipeline: vi.fn(), getHotLeads: vi.fn(), getConnections: vi.fn(),
}));

class ContextChannel {
  static current: ContextChannel | undefined;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  postMessage = vi.fn();
  close() {}
  constructor() { ContextChannel.current = this; }
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("shows only flagged deals belonging to the broadcast account and follows account changes without echoing", async () => {
  vi.stubGlobal("BroadcastChannel", ContextChannel);
  const deal = (id: string, accountId: string | null, name: string, zombie = true): Deal => ({
    id, name, account: accountId ? { id: accountId, name: `Account ${accountId}` } : null,
    amount: 100_000, stage: "Discovery", closeDate: "2026-12-01", lastActivity: null,
    probability: 10, forecast: null, owner: "Owner", pushCount: 0, contacts: 2,
    zombie, drifting: false, idleDays: 40,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["pipeline"], { deals: [
    deal("deal-a", "001A", "Account A contract"),
    deal("deal-b", "001B", "Account B contract"),
    deal("healthy-a", "001A", "Healthy A contract", false),
    deal("orphan", null, "Unlinked contract"),
  ] });
  render(<QueryClientProvider client={client}><DealHealth /></QueryClientProvider>);
  expect(screen.queryByText("Account A contract")).not.toBeInTheDocument();
  const receive = async (id: string) => {
    const bus = ContextChannel.current;
    if (!bus?.onmessage) throw new Error("No context listener registered");
    await act(async () => { bus.onmessage?.({ data: {
      type: "fdc3.organization", name: `Account ${id}`, id: { SFDC: id },
    } }); });
  };
  await receive("001A");
  expect(screen.getByText("Account A contract")).toBeInTheDocument();
  expect(screen.queryByText("Account B contract")).not.toBeInTheDocument();
  expect(screen.queryByText("Healthy A contract")).not.toBeInTheDocument();
  expect(screen.queryByText("Unlinked contract")).not.toBeInTheDocument();
  await receive("001B");
  expect(screen.getByText("Account B contract")).toBeInTheDocument();
  expect(screen.queryByText("Account A contract")).not.toBeInTheDocument();
  await receive("001C");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(ContextChannel.current?.postMessage).not.toHaveBeenCalled();
});