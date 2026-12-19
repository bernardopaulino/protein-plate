"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildExampleDay } from "@/domain/example-day";
import type { Food } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import { addItem, removeItem, setItemCount, type NewItem } from "@/domain/plan";
import type { PlanItem } from "@/domain/protein";
import { saveDayAction } from "@/server/actions/day";

/** What "Today" needs from the profile (comes from the server). */
export interface DayProfile {
  dailyTargetG: number;
  meals: Meal[];
  preWorkoutMeal: Meal | null;
  postWorkoutMeal: Meal | null;
}

/** The foods the person can eat and the ones they like (for the example day). */
export interface PersonalFoods {
  foods: readonly Food[];
  preferred: ReadonlySet<string>;
}

/**
 * `conflict`: the day changed in another tab or device before this one saved; the screen now shows
 * that day.
 */
export type SaveStatus = "saved" | "saving" | "error" | "conflict";

/** Short wait so a burst of changes (the stepper) goes out as a single request. */
export const SAVE_DEBOUNCE_MS = 500;

export function newItemId(): string {
  return crypto.randomUUID().slice(0, 12);
}

/** The person's example day (deterministic for a given seed). */
export function exampleItems(
  profile: DayProfile,
  seed: number,
  personal: PersonalFoods,
): PlanItem[] {
  return buildExampleDay({
    target: profile.dailyTargetG,
    meals: profile.meals,
    postWorkoutMeal: profile.postWorkoutMeal,
    preWorkoutMeal: profile.preWorkoutMeal,
    foods: personal.foods,
    preferred: personal.preferred,
    seed,
  });
}

const sameDay = (a: readonly PlanItem[], b: readonly PlanItem[]) =>
  a.length === b.length &&
  a.every((x, i) => {
    const y = b[i];
    return (
      y !== undefined &&
      x.meal === y.meal &&
      x.foodId === y.foodId &&
      x.portionId === y.portionId &&
      x.count === y.count
    );
  });

/**
 * The day lives in the account (D1). The screen changes at once and the save follows, debounced,
 * one request at a time, always with the latest day. Each save carries the revision it is based on:
 * if the day changed elsewhere first, the server keeps that day and the screen switches to it.
 */
export function useDay({
  initialItems,
  initialRevision,
  profile,
  personal,
}: {
  initialItems: PlanItem[];
  initialRevision: number;
  profile: DayProfile;
  personal: PersonalFoods;
}) {
  const [items, setItems] = useState<PlanItem[]>(initialItems);
  const [example, setExample] = useState(() => ({
    seed: 0,
    active: sameDay(initialItems, exampleItems(profile, 0, personal)),
  }));
  const [status, setStatus] = useState<SaveStatus>("saved");

  /** The day on screen (read by the change functions without waiting for a render). */
  const current = useRef<PlanItem[]>(initialItems);
  /** The revision the server has for the day on screen. */
  const revision = useRef(initialRevision);
  /** The day still to send; null when everything is saved. */
  const latest = useRef<PlanItem[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inFlight.current || latest.current === null) return;
    inFlight.current = true;
    setStatus("saving");
    let outcome: SaveStatus = "saved";
    // While there are newer changes, always send the most recent one
    while (latest.current !== null) {
      const toSend: PlanItem[] = latest.current;
      latest.current = null;
      const result = await saveDayAction({ items: toSend, revision: revision.current }).catch(
        () => null,
      );
      if (!result?.ok) {
        latest.current ??= toSend; // kept for "Try again"
        outcome = "error";
        break;
      }
      revision.current = result.data.revision;
      if (result.data.status === "conflict") {
        // Another tab or device saved first: show its day and drop what was pending here
        latest.current = null;
        current.current = result.data.items;
        setItems(result.data.items);
        setExample((e) => ({ ...e, active: false }));
        outcome = "conflict";
        break;
      }
    }
    inFlight.current = false;
    setStatus(outcome);
  }, []);

  const schedule = useCallback(
    (next: PlanItem[]) => {
      latest.current = next;
      setStatus("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DEBOUNCE_MS);
    },
    [flush],
  );

  // On leaving the page (or hiding the tab), save whatever is pending right away
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      void flush();
    };
  }, [flush]);

  const change = useCallback(
    (fn: (items: PlanItem[]) => PlanItem[], keepExample = false) => {
      const next = fn(current.current);
      current.current = next;
      setItems(next);
      schedule(next);
      if (!keepExample) setExample((e) => ({ ...e, active: false }));
    },
    [schedule],
  );

  const add = useCallback(
    (item: NewItem) => change((list) => addItem(list, item, newItemId())),
    [change],
  );
  const setCount = useCallback(
    (id: string, count: number) => change((list) => setItemCount(list, id, count)),
    [change],
  );
  const remove = useCallback((id: string) => change((list) => removeItem(list, id)), [change]);

  /** "Other options": the next seed of the example day (with the person's foods). */
  const otherOptions = useCallback(() => {
    const seed = example.active ? (example.seed + 1) % 1000 : 0;
    const next = exampleItems(profile, seed, personal);
    setExample({ seed, active: true });
    change(() => next, true);
  }, [change, example, personal, profile]);

  const retry = useCallback(() => void flush(), [flush]);
  /** The revision the server has for the day on screen ("Comi isto hoje" sends it). */
  const currentRevision = useCallback(() => revision.current, []);

  return {
    items,
    isExample: example.active,
    status,
    add,
    setCount,
    remove,
    otherOptions,
    retry,
    currentRevision,
  };
}
