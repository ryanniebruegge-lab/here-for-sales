import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { sendDraft, setItemStatus } from "@/lib/flight.functions";
import type { Draft, FlightItem, SourceLink } from "@/lib/flight";
import { cn } from "@/lib/utils";

const TONE: Record<SourceLink["app"], string> = { salesforce: "sf", hubspot: "hubspot", gmail: "here", amplemarket: "here" };

export function SourceChip({ s }: { s: SourceLink }) {
  return (
    <a href={s.url} target="_blank" rel="noreferrer" data-tone={TONE[s.app]}
      className="inline-flex max-w-full items-center gap-1 rounded-full border border-tone/30 bg-tone-soft px-2 py-0.5 text-[11px] font-medium text-tone-ink hover:underline">
      <span className="truncate">{s.label}</span><ExternalLink className="size-3 shrink-0" />
    </a>
  );
}

export function Sources({ sources }: { sources: SourceLink[] }) {
  return <div className="flex min-w-0 flex-wrap gap-1.5">{sources.map((s) => <SourceChip key={s.url + s.label} s={s} />)}</div>;
}

const STATUS: Record<FlightItem["kind"], string> = { engagement: "Engaged", reply: "Reply drafted", "hot-lead": "Needs first touch", handoff: "Handoff" };
export function StatusPill({ item }: { item: Pick<FlightItem, "kind" | "status"> }) {
  return (
    <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]",
      item.status !== "open" ? "text-muted-foreground" : item.kind === "reply" || item.kind === "handoff" ? "border-warn/40 text-foreground" : "text-foreground")}>
      {item.status === "open" ? STATUS[item.kind] : item.status}
    </span>
  );
}

export function useItemActions() {
  const qc = useQueryClient();
  const setStatus = useServerFn(setItemStatus);
  const send = useServerFn(sendDraft);
  const refresh = () => qc.invalidateQueries({ queryKey: ["flight"] });
  return {
    status: useMutation({ mutationFn: (v: { id: string; status: "done" | "dismissed" }) => setStatus({ data: v }), onSuccess: refresh }),
    send: useMutation({ mutationFn: (v: { id: string; subject: string; body: string }) => send({ data: { ...v, approved: true } }), onSuccess: refresh }),
  };
}

/** Send always goes through this explicit confirmation. */
export function SendConfirm({ open, onOpenChange, draft, onConfirm, pending }: {
  open: boolean; onOpenChange: (o: boolean) => void; draft: Draft; onConfirm: () => void; pending: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Send this email?</AlertDialogTitle>
          <AlertDialogDescription>It goes from your Gmail to {draft.to} with the subject “{draft.subject}”. Nothing is sent until you approve.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={(e) => { e.preventDefault(); onConfirm(); }}>{pending ? "Sending…" : "Approve and send"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ItemCard({ item, onDone }: { item: FlightItem; onDone?: () => void }) {
  const a = useItemActions();
  const [confirm, setConfirm] = useState(false);
  return (
    <li className="min-w-0 space-y-2 px-4 py-3">
      <div className="flex min-w-0 items-start gap-2">
        <p className="min-w-0 flex-1 break-words font-medium leading-snug">{item.title}</p>
        <StatusPill item={item} />
      </div>
      <p className="break-words text-sm text-muted-foreground">{item.reason}</p>
      <Sources sources={item.sources} />
      {item.draft && (
        <blockquote className="line-clamp-3 break-words rounded-md border-l-2 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">{item.draft.body}</blockquote>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button asChild size="sm"><Link to="/flight-deck/task/$id" params={{ id: item.id }} search={(p) => ({ role: p.role })}>Review</Link></Button>
        {item.draft && <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>Send</Button>}
        <Button size="sm" variant="outline" disabled={a.status.isPending} onClick={() => a.status.mutate({ id: item.id, status: "done" }, { onSuccess: () => onDone?.() })}>Mark done</Button>
        <Button size="sm" variant="ghost" disabled={a.status.isPending} onClick={() => a.status.mutate({ id: item.id, status: "dismissed" })}>Dismiss</Button>
      </div>
      {a.send.error && <p className="text-xs text-bad">{(a.send.error as Error).message}</p>}
      {item.draft && (
        <SendConfirm open={confirm} onOpenChange={setConfirm} draft={item.draft} pending={a.send.isPending}
          onConfirm={() => a.send.mutate({ id: item.id, subject: item.draft!.subject, body: item.draft!.body }, { onSuccess: () => { setConfirm(false); onDone?.(); } })} />
      )}
    </li>
  );
}

export function DraftEditor({ item, onSent }: { item: FlightItem; onSent: () => void }) {
  const a = useItemActions();
  const [subject, setSubject] = useState(item.draft?.subject ?? "");
  const [body, setBody] = useState(item.draft?.body ?? "");
  const [confirm, setConfirm] = useState(false);
  if (!item.draft) return null;
  return (
    <div className="space-y-3 p-4">
      <p className="text-xs text-muted-foreground">To {item.draft.to}</p>
      <Input aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
      <Textarea aria-label="Email body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
      {item.draft.threadId && <Sources sources={[{ app: "gmail", label: "Gmail: Draft thread", url: `https://mail.google.com/mail/u/0/#all/${item.draft.threadId}` }]} />}
      <Button disabled={!subject.trim() || !body.trim()} onClick={() => setConfirm(true)}>Send…</Button>
      {a.send.error && <p className="text-xs text-bad">{(a.send.error as Error).message}</p>}
      <SendConfirm open={confirm} onOpenChange={setConfirm} draft={{ ...item.draft, subject }} pending={a.send.isPending}
        onConfirm={() => a.send.mutate({ id: item.id, subject, body }, { onSuccess: () => { setConfirm(false); onSent(); } })} />
    </div>
  );
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <li className={cn("min-w-0 space-y-1 px-4 py-2.5 text-sm", className)}>{children}</li>;
}

export function NotConnected({ app, what }: { app: string; what: string }) {
  return <p className="px-4 py-6 text-center text-sm text-muted-foreground">{app} isn't connected yet — {what} will appear here once it is.</p>;
}
