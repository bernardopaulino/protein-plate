import { cn } from "@/lib/cn";

/**
 * A small plate with the main food of a meal or a recipe (`mealPlate`, `recipePlate`). Decoration:
 * the name is always written next to it. Without an image, an empty plate.
 */
export function Plate({
  image,
  size = "md",
  className,
}: {
  image: string | null;
  /** md: a line of a list. lg: next to a recipe's title. */
  size?: "md" | "lg";
  className?: string;
}) {
  const pixels = size === "md" ? 36 : 56;
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-plate ring-2 ring-plate-rim ring-inset",
        size === "md" ? "size-13" : "size-20",
        className,
      )}
    >
      {image ? (
        // Already the right size and with the hash in the name: nothing for next/image to do
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" width={pixels} height={pixels} loading="lazy" decoding="async" />
      ) : null}
    </span>
  );
}
