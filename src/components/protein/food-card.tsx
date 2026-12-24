import { ProteinNumber } from "./protein-number";

/**
 * A food in the catalog's grid: its name, the portion and the protein in it. A plain link, not a
 * router one: the list handles navigation for all of them (`data-soft-nav`, see useSoftNavigation).
 */
export function FoodCard({
  name,
  portion,
  protein,
  href,
}: {
  name: string;
  portion: string;
  protein: number;
  href: string;
}) {
  return (
    <a
      href={href}
      data-soft-nav=""
      className="flex min-h-16 items-center gap-3 border-t border-border py-3 transition-colors duration-200 hover:border-primary"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block truncate text-sm text-muted">{portion}</span>
      </span>
      <ProteinNumber value={protein} size="lg" className="shrink-0" />
    </a>
  );
}
