// Optional monitoring seam: replace this with Sentry, Datadog, or your provider.
export function reportClientError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  console.error("Client error", { error, route: window.location.pathname, ...context });
}
