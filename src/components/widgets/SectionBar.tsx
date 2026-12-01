export function SectionBar({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center justify-between border-y bg-tone-soft px-4 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-tone-ink">
      <span>{label}</span><span className="tnum">{count}</span>
    </div>
  );
}
