import { notFound } from "next/navigation";

// Unknown paths within a locale: the locale's not-found (with the app layout)
export default function CatchAll() {
  notFound();
}
