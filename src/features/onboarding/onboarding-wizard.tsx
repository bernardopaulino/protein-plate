"use client";

import { AnimatePresence, LazyMotion, MotionConfig, domMax, m } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { ClientProfile } from "@/domain/contracts/profile";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { useRouter } from "@/i18n/navigation";
import { savePreferencesAction } from "@/server/actions/account";
import { STEPS, initialDraft, isComplete, toInput, type Draft } from "./draft";
import { GoalFields } from "./fields/goal-fields";
import { MealsFields } from "./fields/meals-fields";
import { RestrictionsFields } from "./fields/restrictions-fields";
import { clearSavedDraft, useSavedDraft } from "./use-saved-draft";
import { ActionBar, DoneOverlay, ProgressHeader, StepHeader } from "./wizard-chrome";

type Status = "idle" | "saving" | "done" | "error" | "liked";

/** "Como de tudo": every food except the pantry staples (the restrictions filter it later). */
const EVERYTHING = CATALOG.filter((f) => f.role !== "pantry").map((f) => f.id);

/** Welcome form in three steps (goal, meals and training, restrictions); the last one saves. */
export function OnboardingWizard({
  profile,
  userId,
}: {
  profile: ClientProfile | null;
  userId: string;
}) {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(profile, EVERYTHING));
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [status, setStatus] = useState<Status>("idle");
  const stepRef = useRef<HTMLDivElement>(null);

  // A refresh midway keeps what was already chosen (only in this tab and this account)
  useSavedDraft({
    enabled: status !== "done",
    userId,
    draft,
    index,
    setDraft,
    setIndex,
    stepCount: STEPS.length,
  });

  // "Tudo pronto!" for a moment, then the meals. The server may get there first (/comecar redirects
  // once the form is done), and by then the person can be anywhere: the timer goes with the form.
  useEffect(() => {
    if (status !== "done") return;
    const timer = window.setTimeout(() => router.replace("/refeicoes"), 1400);
    return () => window.clearTimeout(timer);
  }, [status, router]);

  const step = STEPS[Math.min(index, STEPS.length - 1)] ?? "goal";
  const last = index >= STEPS.length - 1;
  const valid = isComplete(step, draft, FOOD_INDEX);
  // Not memoized: no step keeps it in an effect dependency list
  const update = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setStatus((s) => (s === "error" || s === "liked" ? "idle" : s));
  };

  const go = (next: number) => {
    setDirection(next > index ? 1 : -1);
    setIndex(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Screen readers: the new step's heading gets focus
  const focusHeading = () => {
    const heading = stepRef.current?.querySelector("h1");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  };

  const submit = async () => {
    setStatus("saving");
    try {
      const result = await savePreferencesAction(toInput(draft, FOOD_INDEX));
      if (!result.ok) {
        if (result.code === "unauthorized") {
          router.replace("/entrar?next=/comecar");
          return;
        }
        // Too few protein sources left: the message says what to change
        setStatus(result.code === "liked_foods" ? "liked" : "error");
        return;
      }
      clearSavedDraft();
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  const next = () => {
    if (!valid) return;
    if (last) void submit();
    else go(index + 1);
  };

  const fields = { draft, update };

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <div className="mx-auto max-w-3xl pb-36 xl:max-w-4xl">
          <ProgressHeader
            steps={STEPS}
            index={index}
            onBack={index > 0 ? () => go(index - 1) : null}
            title={t("title")}
          />

          <div ref={stepRef} className="relative">
            <AnimatePresence
              mode="wait"
              custom={direction}
              initial={false}
              onExitComplete={focusHeading}
            >
              <m.div
                key={step}
                custom={direction}
                variants={{
                  enter: (dir: number) => ({ opacity: 0, x: dir * 48 }),
                  center: { opacity: 1, x: 0 },
                  exit: (dir: number) => ({ opacity: 0, x: dir * -48 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {step === "goal" ? (
                  <>
                    <StepHeader
                      title={t(draft.manual ? "goal.manualTitle" : "goal.title")}
                      lead={t(draft.manual ? "goal.manualLead" : "goal.lead")}
                    />
                    <GoalFields {...fields} />
                  </>
                ) : (
                  <StepHeader title={t(`${step}.title`)} lead={t(`${step}.lead`)} />
                )}
                {step === "meals" ? <MealsFields {...fields} /> : null}
                {step === "restrictions" ? (
                  <>
                    <RestrictionsFields {...fields} />
                    <p className="mt-7 text-sm text-muted">{t("restrictions.laterNote")}</p>
                  </>
                ) : null}
              </m.div>
            </AnimatePresence>
          </div>

          <div aria-live="assertive" className="mt-4">
            {status === "error" || status === "liked" ? (
              <p className="rounded-card border border-border bg-surface p-4">
                {status === "error" ? tc("technicalError") : t("likedError")}
              </p>
            ) : null}
          </div>
        </div>

        <ActionBar
          onBack={index > 0 ? () => go(index - 1) : null}
          onNext={next}
          disabled={!valid || status === "saving" || status === "done"}
          saving={status === "saving"}
          isLast={last}
        />

        <AnimatePresence>{status === "done" ? <DoneOverlay /> : null}</AnimatePresence>
      </MotionConfig>
    </LazyMotion>
  );
}
