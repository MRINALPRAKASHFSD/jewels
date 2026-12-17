/** Return an absolute canonical URL only when the production origin is configured. */
export function canonicalUrl(path: string): string | undefined {
  const origin = import.meta.env["VITE_PUBLIC_SITE_ORIGIN"];
  if (!origin || !path.startsWith("/")) return undefined;

  try {
    const base = new URL(origin);
    if (base.protocol !== "https:" && base.protocol !== "http:") return undefined;
    if (base.username || base.password) return undefined;
    const url = new URL(path, base);
    return url.origin === base.origin ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
