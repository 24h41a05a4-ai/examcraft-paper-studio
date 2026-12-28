/** A full public URL inside the app, including GitHub Pages' repository base path. */
export function appUrl(path = ""): string {
  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return `${window.location.origin}${normalizedBase}${path.replace(/^\/+/, "")}`;
}
