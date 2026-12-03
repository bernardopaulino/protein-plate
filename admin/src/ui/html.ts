/** Server-rendered HTML: all text coming from data or accounts goes through here. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Screen-reader-only text (what's visible already says it another way). */
export function srOnly(text: string): string {
  return `<span class="visually-hidden">${escapeHtml(text)}</span>`;
}
