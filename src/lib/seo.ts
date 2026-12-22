/** Sérialise des données JSON-LD sans permettre de sortir de la balise <script>. */
export function toJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
