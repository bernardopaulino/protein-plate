"use client";

import { useEffect, useRef, useState } from "react";

/** A rotação (graus) que traz a fatia `index` para a frente (o fundo da roda inclinada). */
function frontRotation(index: number, count: number): number {
  return 180 - ((index + 0.5) * 360) / count;
}

/** O passo mais curto entre duas rotações (a roda nunca dá a volta inteira para lá chegar). */
function nearest(previous: number, target: number): number {
  const delta = ((((target - previous) % 360) + 540) % 360) - 180;
  return previous + delta;
}

/**
 * O capítulo que está a meio do ecrã (o índice da refeição, ou null no hero e no total) e a rotação
 * da roda que o traz para a frente. Os capítulos são os filhos com `data-chapter` de `chapters`.
 */
export function useStoryChapter(count: number) {
  const [active, setActive] = useState<number | null>(null);
  const [rotation, setRotation] = useState(0);
  const chapters = useRef<HTMLDivElement>(null);

  // A refeição que está a meio do ecrã comanda a roda (a manivela é o scroll)
  useEffect(() => {
    const root = chapters.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const value =
            entry.target instanceof HTMLElement ? entry.target.dataset.chapter : undefined;
          const index = value === undefined || value === "" ? null : Number(value);
          setActive(index !== null && index < count ? index : null);
        }
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    root.querySelectorAll("[data-chapter]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a rotação acumula a anterior
    setRotation((previous) =>
      nearest(previous, active === null ? 0 : frontRotation(active, count)),
    );
  }, [active, count]);

  return { active, rotation, chapters };
}
