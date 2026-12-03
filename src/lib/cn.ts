import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge doesn't know the theme's font sizes (`text-hero` in globals.css) and took them
 * for colors: `cn("text-hero", "text-primary")` kept only the color (the big numbers came out
 * small). Here they are declared as sizes.
 */
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["hero"] } },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
