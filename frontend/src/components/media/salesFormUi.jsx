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

export const SubmitBar = ({ children, hint }) => (
  <div className="sticky bottom-3 z-10 mt-6 flex flex-col items-stretch gap-2 rounded-2xl border border-neutral-200 bg-white/90 p-3 shadow-lg backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/90 sm:flex-row sm:items-center sm:justify-between">
    {hint && <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">{hint}</p>}
    <div className="flex justify-end">{children}</div>
  </div>
);
