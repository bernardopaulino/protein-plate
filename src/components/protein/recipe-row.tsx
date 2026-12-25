import { Bookmark } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Plate } from "./plate";
import { ProteinNumber } from "./protein-number";

/** A recipe in a list: its plate, its title, a detail (meal and time) and the protein per serving. */
export function RecipeRow({
  href,
  title,
  detail,
  protein,
  image,
  savedLabel,
}: {
  href: string;
  title: string;
  detail: string;
  protein: number;
  /** The plate's main food (`recipePlate`); null = an empty plate. */
  image: string | null;
  /** Only on a saved recipe: what its mark says to a screen reader. */
  savedLabel?: string;
}) {
  return (
    <Link href={href} className="group flex min-h-19 items-center gap-3 py-3">
      <Plate image={image} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-display text-lg leading-tight font-semibold tracking-[-0.01em] underline-offset-4 group-hover:underline">
          {title}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-sm text-muted">
          {savedLabel ? (
            <Bookmark aria-label={savedLabel} className="size-4 fill-current text-primary" />
          ) : null}
          {detail}
        </span>
      </span>
      <ProteinNumber
        value={protein}
        className="shrink-0 text-[1.375rem] leading-none font-semibold"
      />
    </Link>
  );
}
