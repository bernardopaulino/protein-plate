/**
 * Structured data (schema.org as JSON-LD) for Google. It's a data block, not a script that runs:
 * the CSP doesn't block it. `<` is escaped so the text can never close the tag.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
