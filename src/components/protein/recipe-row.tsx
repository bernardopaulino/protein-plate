import { Link } from "@/i18n/navigation";
import { ProteinNumber } from "./protein-number";

/** A recipe in a list: its title, a detail (meal and time) and the protein per serving. */
export function RecipeRow({
  href,
  title,
  detail,
  protein,
}: {
  href: string;
  title: string;
  detail: string;
  protein: number;
}) {
  return (
    <Link href={href} className="group flex min-h-20 items-center gap-4 py-4">
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-display text-lg leading-tight font-semibold tracking-[-0.02em] underline-offset-4 group-hover:underline">
          {title}
        </span>
        <span className="mt-1 block text-muted">{detail}</span>
      </span>
      <ProteinNumber
        value={protein}
        className="shrink-0 text-[1.75rem] leading-none font-semibold"
      />
    </Link>
  );
}
