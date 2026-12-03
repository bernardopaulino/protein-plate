import { Bricolage_Grotesque, Figtree } from "next/font/google";

/** Headings and numbers (the protein number is the visual signature). */
export const bricolage = Bricolage_Grotesque({
  // Latin only: covers Portuguese and English (ã, ç, é…); latin-ext would add 2 preloaded fonts
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "optional",
});

/** Body text. */
export const figtree = Figtree({
  // Latin only: covers Portuguese and English (ã, ç, é…); latin-ext would add 2 preloaded fonts
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "optional",
});
