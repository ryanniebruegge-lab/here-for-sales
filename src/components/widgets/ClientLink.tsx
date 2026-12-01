import { selectOrganization } from "@/lib/fdc3";
import { useSelectedClient } from "@/lib/use-client";
import { cn } from "@/lib/utils";

export function ClientLink({ account, className }: { account: { id: string; name: string } | null | undefined; className?: string }) {
  const sel = useSelectedClient();
  if (!account) return <span className="text-muted-foreground">—</span>;
  const active = sel?.id.SFDC === account.id;
  return (
    <button
      onClick={(e) => { e.stopPropagation(); selectOrganization(account); }}
      className={cn("inline text-left underline-offset-2 hover:underline", active ? "font-semibold text-tone" : "", className)}
    >
      {account.name}
    </button>
  );
}
