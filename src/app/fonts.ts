import { Geist } from "next/font/google";

/**
 * One typeface for everything (headings, body and the protein numbers, always tabular): a calm,
 * neutral grotesque, so the data leads.
 */
export const geist = Geist({
  // Latin only: covers Portuguese and English (ã, ç, é…); latin-ext would add preloaded fonts
  subsets: ["latin"],
  variable: "--font-geist",
  display: "optional",
});
