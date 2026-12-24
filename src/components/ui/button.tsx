import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** A link that looks like a button takes these classes: `<Link className={buttonVariants()}>`. */
export const buttonVariants = cva(
  // Targets of at least 44 px; short transitions (off with prefers-reduced-motion)
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 text-base font-semibold whitespace-nowrap transition-[background-color,color,transform,box-shadow] duration-200 ease-out select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary hover:brightness-110 dark:hover:brightness-95",
        secondary:
          "border border-border bg-surface text-text hover:border-primary/40 hover:bg-primary-soft",
        soft: "bg-primary-soft text-text hover:brightness-95 dark:hover:brightness-125",
        ghost: "text-text hover:bg-primary-soft",
        /** The one action of a `ScreenHero` (light, on the dark green block). */
        hero: "bg-on-hero text-(color:--hero) hover:brightness-95",
        /** Can't be undone (deleting the account). Never for anything about nutrition. */
        danger: "bg-danger text-bg hover:brightness-110 dark:hover:brightness-95",
        link: "min-h-0 rounded-md px-0 text-primary underline underline-offset-4 hover:no-underline",
      },
      size: {
        md: "",
        lg: "min-h-13 px-7 text-lg",
        sm: "min-h-11 px-4 text-sm",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
