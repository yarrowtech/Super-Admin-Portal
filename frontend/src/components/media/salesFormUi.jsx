import React from 'react';

export const INP = 'block w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition-colors focus:ring-2 focus:ring-[var(--portal-accent)]/40 dark:border-neutral-800 dark:bg-neutral-950';
export const INP_ERROR = 'border-rose-400 focus:ring-2 focus:ring-rose-300/50 dark:border-rose-500';

export const FieldError = ({ message }) => (!message ? null : (
  <p className="text-[11px] font-semibold text-rose-500">{message}</p>
));

export const Field = ({ label, icon, children }) => (
  <label className="block min-w-0 space-y-2">
    <span className="block text-sm font-semibold text-neutral-700 dark:text-neutral-300">{label}</span>
    <span className="relative block">
      {icon && (
        <span className="material-symbols-outlined pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-neutral-400">
          {icon}
        </span>
      )}
      {React.cloneElement(children, { className: `${children.props.className || ''} ${icon ? 'pl-9' : ''}` })}
    </span>
  </label>
);

export const OptionPill = ({ active, color, onClick, children, wide }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${wide ? 'flex-1 text-center' : ''} ${
      active
        ? 'border-transparent text-white shadow-sm'
        : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300'
    }`}
    style={active ? { backgroundColor: 'var(--portal-accent)' } : {}}
  >
    {children}
  </button>
);

export const SectionCard = ({ section, children, right }) => (
  <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
    <div className="p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4 dark:border-neutral-800">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--portal-accent-soft)', color: 'var(--portal-accent)' }}
          >
            <span className="material-symbols-outlined text-[18px]">{section.icon}</span>
          </span>
          <h3 className="text-lg font-bold leading-6 text-neutral-900 dark:text-neutral-100">{section.label}</h3>
        </div>
        {right}
      </div>
      {children}
    </div>
  </div>
);

export const DraftBadge = ({ visible, savedAt, relativeSavedLabel, onDiscard }) => {
  if (!visible || !savedAt) return null;
  return (
    <div className="flex items-center gap-2 text-[11px] text-neutral-400 dark:text-neutral-500">
      <span className="material-symbols-outlined text-[14px]">cloud_done</span>
      {relativeSavedLabel(savedAt)}
      <button type="button" onClick={onDiscard} className="font-bold text-rose-500 hover:underline">
        Discard draft
      </button>
    </div>
  );
};

// Shared step navigation for the product questionnaires. Steps already visited
// stay clickable so a caller can jump back to correct an answer mid-call.
export const FormStepper = ({ steps, index, furthest, onJump }) => (
  // Wraps rather than scrolling sideways: a horizontal scrollbar hid the last
  // step ("Review") on narrower screens, so the operator could not see how far
  // through the script they were.
  <div className="mb-6">
    <ol className="flex flex-wrap items-center gap-y-1">
      {steps.map((step, i) => {
        const done = i < index;
        const active = i === index;
        const reachable = i <= furthest;
        return (
          <li key={step.id} className="flex items-center">
            <button
              type="button"
              disabled={!reachable}
              aria-current={active ? 'step' : undefined}
              onClick={() => reachable && onJump(i)}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-[var(--portal-accent)] text-white shadow-sm'
                  : done
                  ? 'text-[var(--portal-accent)] hover:bg-[var(--portal-accent-soft)]'
                  : 'text-neutral-400 dark:text-neutral-500'
              } ${reachable ? '' : 'cursor-not-allowed'}`}
            >
              <span className="material-symbols-outlined text-[16px]">{done ? 'check_circle' : step.icon}</span>
              {step.short || step.label}
            </button>
            {/* Hidden once the row wraps: a connector into a new line points at
                nothing. */}
            {i < steps.length - 1 && <span className="mx-0.5 hidden h-px w-4 bg-neutral-200 lg:block dark:bg-neutral-700" />}
          </li>
        );
      })}
    </ol>
  </div>
);

export const StepNav = ({ step, total, submitting, onPrevious, onNext, submitLabel = 'Submit questionnaire', onSubmit }) => (
  <div className="flex items-center gap-2">
    <button
      type="button"
      onClick={onPrevious}
      disabled={step === 0 || submitting}
      className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-4 py-2.5 text-xs font-bold text-neutral-600 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
    >
      <span className="material-symbols-outlined text-[16px]">arrow_back</span>
      Previous
    </button>
    {step === total - 1 ? (
      <button
        type="button"
        onClick={onSubmit}
        disabled={submitting}
        className="flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting && <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {submitting ? 'Submitting...' : submitLabel}
      </button>
    ) : (
      <button
        type="button"
        onClick={onNext}
        className="flex items-center gap-1.5 rounded-lg bg-[var(--portal-accent)] px-6 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
      >
        Next
        <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
      </button>
    )}
  </div>
);

// The bar is sticky, so it floats over whatever is behind it. The matching
// `pb-24` on the form wrapper is what stops it covering the last fields.
export const SubmitBar = ({ children, hint }) => (
  <div className="sticky bottom-3 z-10 mt-6 flex flex-col items-stretch gap-3 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-lg backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/95 sm:flex-row sm:items-center sm:justify-between">
    {hint && <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">{hint}</p>}
    <div className="flex justify-end sm:shrink-0">{children}</div>
  </div>
);
