"use client";

import { AnimatePresence, LazyMotion, MotionConfig, domMax, m } from "motion/react";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";
import type { ClientProfile } from "@/domain/contracts/profile";
import { FOOD_INDEX } from "@/content/catalog";
import { useRouter } from "@/i18n/navigation";
import { savePreferencesAction } from "@/server/actions/account";
import { STEPS, initialDraft, stepIsValid, toInput, type Draft, type Step } from "./draft";
import { FoodsStep } from "./steps/foods-step";
import { GoalStep } from "./steps/goal-step";
import { KitchenStep } from "./steps/kitchen-step";
import { MealsStep } from "./steps/meals-step";
import { RestrictionsStep } from "./steps/restrictions-step";
import { DoneOverlay, SummaryStep } from "./summary";
import { clearSavedDraft, useSavedDraft } from "./use-saved-draft";
import { ActionBar, ProgressHeader } from "./wizard-chrome";

type Status = "idle" | "saving" | "done" | "error" | "liked";

/**
 * Formulário de boas-vindas (secção 10, ecrã 2): meta, refeições, restrições, alimentos, cozinha e
 * resumo. Também serve para editar as preferências na conta (`mode="edit"`).
 */
export function OnboardingWizard({
  profile,
  userId,
  mode,
}: {
  profile: ClientProfile | null;
  userId: string;
  mode: "onboarding" | "edit";
}) {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(profile));
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [status, setStatus] = useState<Status>("idle");
  const stepRef = useRef<HTMLDivElement>(null);

  // Um refresh a meio não perde o que já foi escolhido (só nesta aba e nesta conta)
  useSavedDraft({
    enabled: mode === "onboarding" && status !== "done",
    userId,
    draft,
    index,
    setDraft,
    setIndex,
  });

  const step: Step = STEPS[index]!;
  const valid = stepIsValid(step, draft, FOOD_INDEX);
  const update = useCallback((patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setStatus((s) => (s === "error" || s === "liked" ? "idle" : s));
  }, []);

  const go = (next: number) => {
    setDirection(next > index ? 1 : -1);
    setIndex(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Leitores de ecrã: o título do passo novo recebe o foco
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
        if (result.code === "liked_foods") {
          setStatus("liked");
          go(STEPS.indexOf("foods"));
          return;
        }
        if (result.code === "unauthorized") {
          router.replace("/entrar?next=/comecar");
          return;
        }
        setStatus("error");
        return;
      }
      clearSavedDraft();
      setStatus("done");
      window.setTimeout(() => router.replace(mode === "edit" ? "/conta" : "/o-meu-dia"), 1400);
    } catch {
      setStatus("error");
    }
  };

  const next = () => {
    if (!valid) return;
    if (step === "summary") void submit();
    else go(index + 1);
  };

  const stepProps = { draft, update };

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <div className="mx-auto max-w-3xl pb-36 xl:max-w-4xl">
          <ProgressHeader
            index={index}
            onBack={index > 0 ? () => go(index - 1) : null}
            title={mode === "edit" ? t("editTitle") : t("title")}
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
                {step === "goal" ? <GoalStep {...stepProps} /> : null}
                {step === "meals" ? <MealsStep {...stepProps} /> : null}
                {step === "restrictions" ? <RestrictionsStep {...stepProps} /> : null}
                {step === "foods" ? <FoodsStep {...stepProps} /> : null}
                {step === "kitchen" ? <KitchenStep {...stepProps} /> : null}
                {step === "summary" ? (
                  <SummaryStep {...stepProps} onEdit={(s) => go(STEPS.indexOf(s))} />
                ) : null}
              </m.div>
            </AnimatePresence>
          </div>

          <div aria-live="assertive" className="mt-4">
            {status === "error" ? (
              <p className="rounded-card border border-border bg-surface p-4">
                {tc("technicalError")}
              </p>
            ) : null}
            {status === "liked" ? (
              <p className="rounded-card border border-border bg-surface p-4">
                {t("summary.likedError")}
              </p>
            ) : null}
          </div>
        </div>

        <ActionBar
          onBack={index > 0 ? () => go(index - 1) : null}
          onNext={next}
          disabled={!valid || status === "saving" || status === "done"}
          saving={status === "saving"}
          isSummary={step === "summary"}
          edit={mode === "edit"}
        />

        <AnimatePresence>{status === "done" ? <DoneOverlay /> : null}</AnimatePresence>
      </MotionConfig>
    </LazyMotion>
  );
}
