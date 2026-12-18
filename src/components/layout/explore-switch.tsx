import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const HALVES = [
  { href: "/alimentos", key: "foods" },
  { href: "/receitas", key: "recipes" },
] as const;

/** Explorar's two halves, Alimentos | Receitas: a pill switch at the top of both pages. */
export function ExploreSwitch({ current }: { current: (typeof HALVES)[number]["key"] }) {
  const t = useTranslations("nav");
  return (
    <nav aria-label={t("explore")} className="mb-5">
      <ul className="inline-flex gap-1 rounded-control border border-border bg-surface p-1">
        {HALVES.map(({ href, key }) => {
          const active = key === current;
          return (
            <li key={key}>
              <Link
                href={href}
                // Recipes need a session; the foods page is public and static
                prefetch={key === "recipes" ? false : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-[0.375rem] px-5 font-semibold text-muted transition-colors duration-200 hover:bg-primary-soft hover:text-text",
                  active && "bg-primary text-on-primary hover:bg-primary hover:text-on-primary",
                )}
              >
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
