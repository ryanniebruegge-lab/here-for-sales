export const money = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}k` : `$${Math.round(n)}`;
export const shortDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—";
export const hoursAgo = (d: string) => {
  const h = Math.round((Date.now() - new Date(d).getTime()) / 3_600_000);
  return h < 48 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};
