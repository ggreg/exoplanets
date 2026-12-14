"use client";
/** Predict-then-check questions and written reflections, saved in the progress store. */
import { useId, type ReactNode } from "react";
import { setAnswer, setChoice, setRevealed, useHydrated, useProgress } from "@/lib/state/store";

export interface Choice {
  value: string;
  label: string;
}

/**
 * Multiple-choice prediction. The explanation stays hidden until the student has
 * committed to an answer and pressed "Check".
 */
export function Prediction({
  id,
  prompt,
  choices,
  correct,
  explanation,
  children,
}: {
  id: string;
  prompt: ReactNode;
  choices: Choice[];
  /** value of the correct choice; omit for open predictions with no single right answer */
  correct?: string;
  explanation: ReactNode;
  /** optional: something to try (shown after checking) */
  children?: ReactNode;
}) {
  const p = useProgress();
  const hydrated = useHydrated();
  const picked = hydrated ? p.choices[id] : undefined;
  const revealed = hydrated ? !!p.revealed[id] : false;
  const name = useId();
  return (
    <section className="panel print-avoid my-8 border-l-2 !border-l-amber p-5 sm:p-6" aria-labelledby={`${name}-q`}>
      <div className="eyebrow text-amber">Predict first</div>
      <p id={`${name}-q`} className="mt-2 font-display text-xl leading-snug text-paper">
        {prompt}
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-labelledby={`${name}-q`}>
        {choices.map((c) => {
          const isPicked = picked === c.value;
          const state = revealed && correct ? (c.value === correct ? "right" : isPicked ? "wrong" : "") : "";
          return (
            <label
              key={c.value}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[0.95rem] transition-colors ${
                state === "right"
                  ? "border-cyan-deep bg-cyan/10 text-paper"
                  : state === "wrong"
                    ? "border-rose/60 bg-rose/10 text-paper"
                    : isPicked
                      ? "border-amber-deep bg-amber/10 text-paper"
                      : "border-line text-paper-dim hover:border-ink-500 hover:bg-ink-700/50"
              }`}
            >
              <input type="radio" name={name} className="accent-amber" checked={isPicked} disabled={revealed} onChange={() => setChoice(id, c.value)} />
              <span>{c.label}</span>
              {state === "right" && <span className="ml-auto text-xs text-cyan">correct</span>}
              {state === "wrong" && <span className="ml-auto text-xs text-rose">your pick</span>}
            </label>
          );
        })}
      </div>
      {!revealed ? (
        <div className="mt-4 flex items-center gap-3">
          <button type="button" className="btn btn-primary" disabled={!picked} onClick={() => setRevealed(id)}>
            Lock in my prediction
          </button>
          {!picked && <span className="text-sm text-paper-mute">Choose an answer to continue — being wrong is fine.</span>}
        </div>
      ) : (
        <div className="mt-5 animate-rise border-t border-line-soft pt-4" aria-live="polite">
          {correct && <p className="mb-2 text-sm font-medium">{picked === correct ? <span className="text-cyan">Your prediction was right.</span> : <span className="text-amber">Not quite — and that is how you learn something.</span>}</p>}
          <div className="text-[0.98rem] leading-relaxed text-paper-dim [&_strong]:text-paper [&>*+*]:mt-3">{explanation}</div>
          {children && <div className="mt-4">{children}</div>}
        </div>
      )}
    </section>
  );
}

/** Free-text reflection, saved as the student types. */
export function Reflect({ id, prompt, placeholder = "Write your thinking here…", rows = 3, hint }: { id: string; prompt: ReactNode; placeholder?: string; rows?: number; hint?: ReactNode }) {
  const p = useProgress();
  const hydrated = useHydrated();
  const value = hydrated ? (p.answers[id] ?? "") : "";
  const fid = useId();
  return (
    <section className="panel print-avoid my-8 border-l-2 !border-l-violet p-5 sm:p-6">
      <div className="eyebrow text-violet">Your notebook</div>
      <label htmlFor={fid} className="mt-2 block font-display text-xl leading-snug text-paper">
        {prompt}
      </label>
      <textarea id={fid} className="field mt-4 resize-y leading-relaxed" rows={rows} placeholder={placeholder} value={value} onChange={(e) => setAnswer(id, e.target.value)} />
      <div className="mt-2 flex flex-wrap items-start justify-between gap-2 text-xs text-paper-mute">
        <span>{hint}</span>
        <span>{value ? "Saved on this device" : "Saved on this device as you type"}</span>
      </div>
    </section>
  );
}

/** Explanation hidden behind a button, for "think first, then look". */
export function Reveal({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group my-5 rounded-xl border border-line bg-ink-800/50 px-5 py-3">
      <summary className="cursor-pointer list-none text-[0.95rem] font-medium text-cyan">
        <span className="mr-2 inline-block transition-transform group-open:rotate-90">›</span>
        {label}
      </summary>
      <div className="mt-3 text-[0.98rem] leading-relaxed text-paper-dim [&_strong]:text-paper [&>*+*]:mt-3">{children}</div>
    </details>
  );
}
