"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildExampleDay } from "@/domain/example-day";
import type { Food } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import { addItem, removeItem, setItemCount, type NewItem } from "@/domain/plan";
import type { PlanItem } from "@/domain/protein";
import { saveDayAction } from "@/server/actions/day";

/** What the meals need from the profile (comes from the server). */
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
 * The newest revision this tab has saved. "Back" can bring the page as it was before that: Next
 * drops a refresh that was waiting for another request when the person went back.
 */
export const tab = { savedRevision: 0 };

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
  onOutdated,
}: {
  initialItems: PlanItem[];
  initialRevision: number;
  profile: DayProfile;
  personal: PersonalFoods;
  /**
   * The page, as it was loaded, is behind what is saved: on leaving it after a change, or on coming
   * back to an old copy of it.
   */
  onOutdated?: () => void;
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
  /** The save going on: one at a time, and it takes newer changes along. */
  const inFlight = useRef<Promise<SaveStatus> | null>(null);

  const send = useCallback(async (): Promise<SaveStatus> => {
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
      tab.savedRevision = result.data.revision;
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
    inFlight.current = null;
    setStatus(outcome);
    return outcome;
  }, []);

  /** Sends what is pending now; settles when the server has the day on screen (or refused it). */
  const flush = useCallback((): Promise<SaveStatus> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inFlight.current) return inFlight.current;
    if (latest.current === null) return Promise.resolve("saved");
    inFlight.current = send();
    return inFlight.current;
  }, [send]);

  const schedule = useCallback(
    (next: PlanItem[]) => {
      latest.current = next;
      setStatus("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DEBOUNCE_MS);
    },
    [flush],
  );

  // The page was loaded again with a newer day (changed elsewhere) and nothing here is pending
  const loaded = useRef(initialRevision);
  useEffect(() => {
    loaded.current = initialRevision;
    if (initialRevision <= revision.current || latest.current || inFlight.current) return;
    revision.current = initialRevision;
    current.current = initialItems;
    setItems(initialItems);
    setExample((e) => ({ ...e, active: false }));
  }, [initialItems, initialRevision]);

  const outdated = useRef(onOutdated);
  useEffect(() => {
    outdated.current = onOutdated;
  }, [onOutdated]);
  useEffect(() => {
    if (loaded.current < tab.savedRevision) outdated.current?.();
  }, []);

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
      void flush().then(() => {
        if (revision.current > loaded.current) outdated.current?.();
      });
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

  return {
    items,
    isExample: example.active,
    status,
    add,
    setCount,
    remove,
    otherOptions,
    flush,
  };
}
