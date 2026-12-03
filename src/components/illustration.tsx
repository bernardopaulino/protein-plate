import { cn } from "@/lib/cn";

/**
 * Illustration (Fluent Emoji 3D, 160 px WebP). Decorative: the adjacent text says what it is. A
 * plain `<img>` rather than next/image: images don't go through the optimizer (the Worker has no
 * images binding), and next/image is a client component that added ~10 KB of JavaScript to every
 * page with illustrations. No "use client" and no animations.
 */
export function Illustration({
  src,
  size = 48,
  className,
}: {
  src: string | undefined;
  size?: number;
  className?: string;
}) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see above
    <img
      src={src}
      alt=""
      aria-hidden
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={cn("shrink-0 select-none", className)}
      draggable={false}
    />
  );
}
