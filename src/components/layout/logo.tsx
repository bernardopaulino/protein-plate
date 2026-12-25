/** The logo: the ring is the day's wheel, with one slice filled. No dependencies, so the global error pages can use it too. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight whitespace-nowrap">
      <svg aria-hidden viewBox="0 0 32 32" className="size-8">
        <circle cx="16" cy="16" r="15" fill="var(--primary)" />
        <circle cx="16" cy="16" r="9.5" fill="var(--bg)" />
        <path d="M16 6.5a9.5 9.5 0 0 1 9.5 9.5H16z" fill="var(--accent)" />
      </svg>
      Protein Plate
    </span>
  );
}
