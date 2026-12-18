import React, { useEffect, useMemo, useRef, useState } from 'react';
import { departmentApi } from '../../services/departments';
import { loadDraft, clearDraft, useDraftAutosave, relativeSavedLabel } from './useDraftAutosave';
import { INP, INP_ERROR, Field, FieldError, SectionCard, DraftBadge, SubmitBar, FormStepper, StepNav } from './salesFormUi';
import {
  POS_SECTIONS,
  POS_INTERNAL_FIELDS,
  POS_ALL_QUESTIONS,
  RESTAURANT_TYPES,
  posAnswerToString,
  posHasAnswer,
} from './posColdCallQuestions';

const today = () => new Date().toISOString().slice(0, 10);

const emptyBusiness = {
  businessName: '',
  buyerName: '',
  phone: '',
  city: '',
  callerName: '',
  callDate: today(),
  restaurantType: '',
};

const emptyInternal = POS_INTERNAL_FIELDS.reduce((acc, field) => ({ ...acc, [field.id]: '' }), {});

const BUSINESS_FIELDS = [
  { id: 'businessName', label: 'Restaurant / Business Name *', icon: 'storefront', placeholder: 'Business name', required: true },
  { id: 'buyerName', label: 'Contact Person Name *', icon: 'person', placeholder: 'Full name', required: true },
  { id: 'phone', label: 'Contact Number *', icon: 'call', placeholder: '10-digit mobile', required: true, type: 'tel' },
  { id: 'city', label: 'City / Location', icon: 'location_city', placeholder: 'City' },
  { id: 'callerName', label: 'Caller / Sales Executive Name *', icon: 'support_agent', placeholder: 'Your name', required: true },
];

// Step ids drive both the stepper and validation. 0 = business info,
// 1..n = scripted sections, then internal notes, then review.
const STEPS = [
  { id: 'business', short: 'Business', icon: 'storefront' },
  // Named per section rather than by first word: "Current Business Operations"
  // and "Business Pain Points" both reduced to ambiguous labels that way, so the
  // stepper showed "Business" twice.
  ...POS_SECTIONS.map((section) => ({
    id: section.id,
    short: { operations: 'Operations', painpoints: 'Pain Points', budget: 'Budget' }[section.id]
      || section.label.split(' ')[0],
    icon: section.icon,
  })),
  { id: 'internal', short: 'Internal', icon: 'lock' },
  { id: 'review', short: 'Review', icon: 'fact_check' },
];

const ChoiceGroup = ({ name, kind, options, value, onChange, invalid }) => {
  const multi = kind === 'checkbox';
  const selected = multi ? (Array.isArray(value) ? value : []) : value;
  const toggle = (option) => {
    if (!multi) return onChange(option);
    return onChange(selected.includes(option) ? selected.filter((o) => o !== option) : [...selected, option]);
  };
  return (
    <div
      role={multi ? 'group' : 'radiogroup'}
      className={`grid grid-cols-1 gap-2 sm:grid-cols-2 ${invalid ? 'rounded-xl ring-1 ring-rose-300 ring-offset-2 dark:ring-offset-neutral-900' : ''}`}
    >
      {options.map((option) => {
        const active = multi ? selected.includes(option) : selected === option;
        return (
          <label
            key={option}
            className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition ${
              active
                ? 'border-[var(--portal-accent)] bg-[var(--portal-accent-soft)] font-semibold text-neutral-900 dark:text-neutral-100'
                : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300'
            }`}
          >
            <input
              type={multi ? 'checkbox' : 'radio'}
              name={name}
              checked={active}
              onChange={() => toggle(option)}
              className="h-4 w-4 shrink-0 accent-[var(--portal-accent)]"
            />
            <span className="min-w-0 break-words">{option}</span>
          </label>
        );
      })}
    </div>
  );
};

const QuestionBlock = ({ question, index, value, onChange, error }) => (
  <div className={`space-y-2.5 ${question.followUp ? 'ml-0 border-l-2 border-neutral-100 pl-4 dark:border-neutral-800 sm:ml-3' : ''}`}>
    <div className="flex items-start gap-2">
      {!question.followUp && (
        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--portal-accent-soft)] text-[10px] font-black text-[var(--portal-accent)]">
          {index}
        </span>
      )}
      <p className="text-sm font-semibold leading-5 text-neutral-800 dark:text-neutral-100">
        {question.followUp && <span className="mr-1 text-xs font-bold text-neutral-400">Follow-up ·</span>}
        {question.question}
        {question.required && <span className="ml-1 text-rose-500">*</span>}
        {question.kind === 'checkbox' && (
          <span className="ml-1.5 text-[11px] font-bold text-neutral-400">(select all that apply)</span>
        )}
      </p>
    </div>
    <ChoiceGroup
      name={question.id}
      kind={question.kind}
      options={question.options}
      value={value}
      onChange={onChange}
      invalid={Boolean(error)}
    />
    <FieldError message={error} />
  </div>
);

const ReviewRow = ({ label, value }) => (
  <div className="grid grid-cols-1 gap-0.5 border-b border-neutral-100 py-2.5 last:border-0 dark:border-neutral-800 sm:grid-cols-[1fr_1fr] sm:gap-4">
    <dt className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">{label}</dt>
    <dd className={`text-sm ${value ? 'font-semibold text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'}`}>
      {value || 'Not answered'}
    </dd>
  </div>
);

const PosColdCallForm = ({ token, project, projects = [], category, userId, onSubmitted, onProgress, sharedForm }) => {
  const draftKey = sharedForm ? null : `salesQueryDraft:pos:${userId || 'anon'}:${project.code}:${category.id}`;
  const draft = useMemo(() => loadDraft(draftKey), [draftKey]);

  const [business, setBusiness] = useState(() => ({ ...emptyBusiness, ...(draft?.value?.business || {}) }));
  const [answers, setAnswers] = useState(() => draft?.value?.answers || {});
  const [internal, setInternal] = useState(() => ({ ...emptyInternal, ...(draft?.value?.internal || {}) }));
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [draftDismissed, setDraftDismissed] = useState(false);
  const submittedRef = useRef(false);
  const topRef = useRef(null);

  // CRM clients already captured for this product, offered as a prefill source
  // so a caller working a known lead does not retype what the CRM holds.
  // Shared (public link) fills have no session to authorise the lookup.
  const [crmClients, setCrmClients] = useState([]);
  const [crmPick, setCrmPick] = useState(null);
  // Typed query for the prefill combobox. The list runs to hundreds of clients,
  // so it is searched rather than scrolled.
  const [crmQuery, setCrmQuery] = useState('');
  const [crmOpen, setCrmOpen] = useState(false);
  const [crmActive, setCrmActive] = useState(0);
  const [crmTotal, setCrmTotal] = useState(0);
  const crmBoxRef = useRef(null);

  // Searched on the server, debounced. The CRM holds tens of thousands of
  // clients, so the browser never receives the whole list: the first load is a
  // seed of suggestions and each keystroke resolves against the database.
  useEffect(() => {
    if (sharedForm || !token || !project?.code) return undefined;
    let live = true;
    const term = crmQuery.trim();
    const run = () => departmentApi.crmClientOptions(token, project.code, term || undefined)
      .then((rows) => {
        if (!live) return;
        const list = Array.isArray(rows) ? rows : [];
        setCrmClients(list);
        // Only the unfiltered load reports how many are available to search.
        if (!term) setCrmTotal(list.length);
      })
      .catch(() => { if (live) setCrmClients([]); });
    // The seed load fires at once; typed terms wait for a pause in typing.
    const timer = term ? setTimeout(run, 250) : (run(), null);
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [token, project?.code, sharedForm, crmQuery]);

  // Close the suggestion list when focus leaves the combobox entirely.
  useEffect(() => {
    if (!crmOpen) return undefined;
    const onDown = (e) => {
      if (crmBoxRef.current && !crmBoxRef.current.contains(e.target)) setCrmOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [crmOpen]);

  // Already filtered by the server (name, contact person, phone, client id or
  // email), so these are the rows to show as they arrive.
  const crmMatches = crmClients;

  const applyCrmClient = (client) => {
    setCrmPick(client);
    setCrmOpen(false);
    setCrmQuery('');
    if (!client) return;
    // Only fills what the CRM actually has; anything blank there is left for the
    // caller rather than overwritten with an empty string.
    setBusiness((prev) => ({
      ...prev,
      businessName: client.name || prev.businessName,
      buyerName: client.contactPerson || prev.buyerName,
      phone: String(client.phone || '').replace(/\D/g, '').slice(0, 10) || prev.phone,
      // The CRM keeps one free-text address, not a city, so City stays the
      // caller's to fill rather than receiving a whole postal address.
    }));
    setErrors({});
  };

  const crmKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!crmOpen) { setCrmActive(0); return setCrmOpen(true); }
      const step = e.key === 'ArrowDown' ? 1 : -1;
      return setCrmActive((i) => Math.min(crmMatches.length - 1, Math.max(0, i + step)));
    }
    if (e.key === 'Enter' && crmOpen && crmMatches[crmActive]) {
      e.preventDefault();
      return applyCrmClient(crmMatches[crmActive]);
    }
    if (e.key === 'Escape') return setCrmOpen(false);
    return undefined;
  };

  const savedAt = useDraftAutosave(draftKey, { business, answers, internal }, !submitting);

  const setBusinessField = (id, value) => {
    setBusiness((prev) => ({ ...prev, [id]: value }));
    setErrors((prev) => (prev[id] ? { ...prev, [id]: '' } : prev));
  };
  const setAnswer = (id, value) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setErrors((prev) => (prev[id] ? { ...prev, [id]: '' } : prev));
  };
  const setInternalField = (id, value) => {
    setInternal((prev) => ({ ...prev, [id]: value }));
    setErrors((prev) => (prev[id] ? { ...prev, [id]: '' } : prev));
  };

  const totalFields = BUSINESS_FIELDS.length + 2 + POS_ALL_QUESTIONS.length + POS_INTERNAL_FIELDS.length;
  const filledCount = useMemo(() => {
    const businessFilled = [...BUSINESS_FIELDS.map((f) => business[f.id]), business.callDate, business.restaurantType]
      .filter((v) => String(v ?? '').trim()).length;
    const answered = POS_ALL_QUESTIONS.filter((q) => posHasAnswer(answers[q.id])).length;
    const internalFilled = POS_INTERNAL_FIELDS.filter((f) => String(internal[f.id] ?? '').trim()).length;
    return businessFilled + answered + internalFilled;
  }, [business, answers, internal]);
  const fillPct = totalFields ? Math.round((filledCount / totalFields) * 100) : 0;

  useEffect(() => { onProgress?.(fillPct); }, [fillPct, onProgress]);

  const validateStep = (index) => {
    const next = {};
    const stepId = STEPS[index].id;
    if (stepId === 'business') {
      BUSINESS_FIELDS.filter((f) => f.required).forEach((f) => {
        if (!business[f.id].trim()) next[f.id] = 'This field is required.';
      });
      if (business.phone.trim() && business.phone.trim().length < 10) next.phone = 'Enter a 10-digit mobile number.';
      if (!business.callDate) next.callDate = 'Select the date of the call.';
    } else if (stepId === 'internal') {
      POS_INTERNAL_FIELDS.filter((f) => f.required).forEach((f) => {
        if (!String(internal[f.id] ?? '').trim()) next[f.id] = 'This field is required.';
      });
    } else {
      const section = POS_SECTIONS.find((s) => s.id === stepId);
      section?.questions.filter((q) => q.required).forEach((q) => {
        if (!posHasAnswer(answers[q.id])) next[q.id] = 'Please record an answer.';
      });
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goTo = (index) => {
    setStep(index);
    setFurthest((prev) => Math.max(prev, index));
    setErrors({});
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    goTo(Math.min(step + 1, STEPS.length - 1));
  };
  const handlePrevious = () => goTo(Math.max(step - 1, 0));

  const buildAnswers = () => {
    const rows = [
      { question: 'Type of Restaurant', answer: business.restaurantType },
      { question: 'Date of Call', answer: business.callDate },
      { question: 'Caller / Sales Executive', answer: business.callerName.trim() },
      ...POS_ALL_QUESTIONS.map((q) => ({ question: q.question, answer: posAnswerToString(answers[q.id]) })),
      ...POS_INTERNAL_FIELDS
        .filter((f) => f.id !== 'mainProblem' && f.id !== 'additionalRemarks')
        .map((f) => ({ question: `[Internal] ${f.label}`, answer: String(internal[f.id] ?? '').trim() })),
    ];
    // The answers sub-schema requires both fields, so drop blanks rather than
    // letting Mongoose reject the whole submission.
    return rows.filter((row) => row.question && row.answer);
  };

  const handleSubmit = async () => {
    if (submitting || submittedRef.current) return;
    // Re-check every gated step, not just the current one: the stepper lets the
    // caller jump back, so "review" alone is not proof the earlier steps passed.
    for (let i = 0; i < STEPS.length - 1; i += 1) {
      if (!validateStep(i)) { goTo(i); return; }
    }
    setErrors({});
    submittedRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const notes = [
        internal.mainProblem.trim() && `Main problem identified: ${internal.mainProblem.trim()}`,
        internal.additionalRemarks.trim() && `Remarks: ${internal.additionalRemarks.trim()}`,
      ].filter(Boolean).join('\n');

      const fd = new FormData();
      fd.append('project', JSON.stringify({ code: project.code, name: project.name }));
      fd.append('projects', JSON.stringify(projects.length
        ? projects.map(({ code, name }) => ({ code, name }))
        : [{ code: project.code, name: project.name }]));
      fd.append('buyerCategory', category.label);
      fd.append('buyerName', business.buyerName.trim());
      fd.append('businessName', business.businessName.trim());
      fd.append('phone', business.phone.trim());
      fd.append('city', business.city.trim());
      fd.append('location', business.city.trim());
      fd.append('businessType', business.restaurantType);
      fd.append('notes', notes);
      fd.append('answers', JSON.stringify(buildAnswers()));

      const receipt = sharedForm
        ? await departmentApi.submitPublicSalesForm(sharedForm.key, fd, sharedForm.visit)
        : await departmentApi.createSalesQuery(token, fd);
      clearDraft(draftKey);
      onSubmitted(receipt);
    } catch (err) {
      submittedRef.current = false;
      setSubmitError(err?.message || 'Failed to submit the cold-call record.');
    } finally {
      setSubmitting(false);
    }
  };

  const discardDraft = () => {
    clearDraft(draftKey);
    setBusiness({ ...emptyBusiness });
    setAnswers({});
    setInternal({ ...emptyInternal });
    setErrors({});
    setStep(0);
    setFurthest(0);
    setDraftDismissed(true);
  };

  const stepId = STEPS[step].id;
  const activeSection = POS_SECTIONS.find((s) => s.id === stepId);
  const questionNumber = (sectionId, i) => {
    const before = POS_SECTIONS.slice(0, POS_SECTIONS.findIndex((s) => s.id === sectionId))
      .reduce((n, s) => n + s.questions.filter((q) => !q.followUp).length, 0);
    const within = activeSection.questions.slice(0, i).filter((q) => !q.followUp).length;
    return before + within + 1;
  };

  return (
    <div className="sales-questionnaire mx-auto w-full max-w-3xl pb-24" ref={topRef}>
      <div className="mb-5 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--portal-accent-soft)]">
              <span className="material-symbols-outlined text-[20px] text-[var(--portal-accent)]">restaurant</span>
            </span>
            <div>
              <p className="text-sm font-black text-neutral-900 dark:text-neutral-100">
                Restaurant POS &middot; Cold Calling &amp; Lead Qualification
              </p>
              <p className="text-[11px] font-semibold text-neutral-400">
                {project.name} &middot; {category.label} &middot; Step {step + 1} of {STEPS.length}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-black text-[var(--portal-accent)]">{fillPct}% filled</span>
            <DraftBadge visible={!draftDismissed} savedAt={savedAt} relativeSavedLabel={relativeSavedLabel} onDiscard={discardDraft} />
          </div>
        </div>
        <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800">
          <div
            className="h-full rounded-r-full bg-[var(--portal-accent)] transition-all duration-500 ease-out"
            style={{ width: `${Math.round(((step + 1) / STEPS.length) * 100)}%` }}
          />
        </div>
      </div>

      <FormStepper steps={STEPS} index={step} furthest={furthest} onJump={goTo} />

      {stepId === 'business' && (
        <SectionCard section={{ label: 'Business Information', icon: 'storefront' }}>
          <p className="-mt-2 mb-5 text-xs text-neutral-500 dark:text-neutral-400">
            Capture who you are speaking with before starting the script.
          </p>
          {/* Gated on the seed count, not the current results: a search that
              matches nothing must not make the whole picker disappear. */}
          {crmTotal > 0 && (
            <div className="mb-5 rounded-xl border border-[var(--portal-accent)]/30 bg-[var(--portal-accent-soft)] p-3">
              <Field label={`Prefill from ${project.code} CRM client`} icon="contact_page">
                <div ref={crmBoxRef} className="relative">
                  <input
                    type="text"
                    className={INP}
                    role="combobox"
                    aria-expanded={crmOpen}
                    aria-autocomplete="list"
                    autoComplete="off"
                    placeholder="Search clients by name, contact, phone or ID…"
                    value={crmOpen ? crmQuery : (crmPick?.name || '')}
                    onFocus={() => { setCrmQuery(''); setCrmOpen(true); }}
                    onChange={(e) => { setCrmQuery(e.target.value); setCrmActive(0); setCrmOpen(true); }}
                    onKeyDown={crmKeyDown}
                  />
                  {crmPick && !crmOpen && (
                    <button
                      type="button"
                      aria-label="Clear prefilled client"
                      onClick={() => applyCrmClient(null)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  )}
                  {crmOpen && (
                    <ul
                      role="listbox"
                      className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
                    >
                      {crmMatches.length === 0 ? (
                        <li className="px-3 py-2.5 text-xs text-neutral-500">
                          No client matches “{crmQuery}”. Type the details manually below.
                        </li>
                      ) : crmMatches.map((c, i) => (
                        <li key={c._id}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={i === crmActive}
                            onMouseEnter={() => setCrmActive(i)}
                            onClick={() => applyCrmClient(c)}
                            className={`block w-full px-3 py-2 text-left ${
                              i === crmActive ? 'bg-[var(--portal-accent-soft)]' : ''
                            }`}
                          >
                            <span className="block truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">{c.name}</span>
                            <span className="block truncate text-[11px] text-neutral-500">
                              {[c.contactPerson, c.phone, c.clientId].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Field>
              <p className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                {crmPick
                  ? `Prefilled from ${crmPick.name}. Edit anything below, or clear to start blank.`
                  : 'Fills business name, contact person and phone from the CRM. You can edit anything after.'}
              </p>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {BUSINESS_FIELDS.map((field) => (
              <div key={field.id} className="space-y-1.5">
                <Field label={field.label} icon={field.icon}>
                  <input
                    type={field.type || 'text'}
                    className={`${INP} ${errors[field.id] ? INP_ERROR : ''}`}
                    placeholder={field.placeholder}
                    maxLength={field.id === 'phone' ? 10 : undefined}
                    value={business[field.id]}
                    onChange={(e) => setBusinessField(
                      field.id,
                      field.id === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value,
                    )}
                  />
                </Field>
                <FieldError message={errors[field.id]} />
              </div>
            ))}
            <div className="space-y-1.5">
              <Field label="Date of Call *" icon="event">
                <input
                  type="date"
                  className={`${INP} ${errors.callDate ? INP_ERROR : ''}`}
                  value={business.callDate}
                  onChange={(e) => setBusinessField('callDate', e.target.value)}
                />
              </Field>
              <FieldError message={errors.callDate} />
            </div>
            <div className="sm:col-span-2">
              <Field label="Type of Restaurant" icon="restaurant_menu">
                <select
                  className={INP}
                  value={business.restaurantType}
                  onChange={(e) => setBusinessField('restaurantType', e.target.value)}
                >
                  <option value="">Select a type</option>
                  {RESTAURANT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </Field>
            </div>
          </div>
        </SectionCard>
      )}

      {activeSection && (
        <SectionCard
          section={{ label: activeSection.label, icon: activeSection.icon }}
          right={
            <span className="text-[11px] font-bold text-neutral-400">
              {activeSection.questions.filter((q) => posHasAnswer(answers[q.id])).length}/{activeSection.questions.length} answered
            </span>
          }
        >
          <p className="-mt-2 mb-5 text-xs text-neutral-500 dark:text-neutral-400">{activeSection.description}</p>
          <div className="space-y-6">
            {activeSection.questions.map((question, i) => (
              <QuestionBlock
                key={question.id}
                question={question}
                index={questionNumber(activeSection.id, i)}
                value={answers[question.id]}
                onChange={(value) => setAnswer(question.id, value)}
                error={errors[question.id]}
              />
            ))}
          </div>
        </SectionCard>
      )}

      {stepId === 'internal' && (
        <SectionCard section={{ label: 'Internal Sales Team Information', icon: 'lock' }}>
          <div className="-mt-2 mb-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-900/20">
            <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400">visibility_off</span>
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              Internal only. Do not read these out to the restaurant owner.
            </p>
          </div>
          <div className="space-y-6">
            {POS_INTERNAL_FIELDS.map((field) => (
              <div key={field.id} className="space-y-2">
                {field.kind === 'radio' ? (
                  <>
                    <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">
                      {field.label}{field.required && <span className="ml-1 text-rose-500">*</span>}
                    </p>
                    <ChoiceGroup
                      name={field.id}
                      kind="radio"
                      options={field.options}
                      value={internal[field.id]}
                      onChange={(value) => setInternalField(field.id, value)}
                      invalid={Boolean(errors[field.id])}
                    />
                  </>
                ) : (
                  <Field label={field.label} icon={field.kind === 'date' ? 'event' : undefined}>
                    {field.kind === 'textarea' ? (
                      <textarea
                        rows={3}
                        className={`${INP} resize-none`}
                        placeholder={field.placeholder}
                        value={internal[field.id]}
                        onChange={(e) => setInternalField(field.id, e.target.value)}
                      />
                    ) : (
                      <input
                        type={field.kind === 'date' ? 'date' : 'text'}
                        className={INP}
                        placeholder={field.placeholder}
                        value={internal[field.id]}
                        onChange={(e) => setInternalField(field.id, e.target.value)}
                      />
                    )}
                  </Field>
                )}
                <FieldError message={errors[field.id]} />
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {stepId === 'review' && (
        <SectionCard section={{ label: 'Review before submitting', icon: 'fact_check' }}>
          <p className="-mt-2 mb-5 text-xs text-neutral-500 dark:text-neutral-400">
            Check every answer, then submit. Use the steps above to correct anything.
          </p>
          <div className="space-y-5">
            <div>
              <h4 className="mb-1 text-xs font-black uppercase tracking-wide text-[var(--portal-accent)]">Business Information</h4>
              <dl>
                {BUSINESS_FIELDS.map((f) => (
                  <ReviewRow key={f.id} label={f.label.replace(' *', '')} value={business[f.id].trim()} />
                ))}
                <ReviewRow label="Date of Call" value={business.callDate} />
                <ReviewRow label="Type of Restaurant" value={business.restaurantType} />
              </dl>
            </div>
            {POS_SECTIONS.map((section) => (
              <div key={section.id}>
                <h4 className="mb-1 text-xs font-black uppercase tracking-wide text-[var(--portal-accent)]">{section.label}</h4>
                <dl>
                  {section.questions.map((q) => (
                    <ReviewRow key={q.id} label={q.question} value={posAnswerToString(answers[q.id])} />
                  ))}
                </dl>
              </div>
            ))}
            <div>
              <h4 className="mb-1 text-xs font-black uppercase tracking-wide text-[var(--portal-accent)]">Internal (not shared with prospect)</h4>
              <dl>
                {POS_INTERNAL_FIELDS.map((f) => (
                  <ReviewRow key={f.id} label={f.label} value={String(internal[f.id] ?? '').trim()} />
                ))}
              </dl>
            </div>
          </div>
        </SectionCard>
      )}

      {submitError && (
        <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {submitError}
        </div>
      )}

      <SubmitBar hint={`${filledCount}/${totalFields} fields completed · Step ${step + 1} of ${STEPS.length}`}>
        <StepNav
          step={step}
          total={STEPS.length}
          submitting={submitting}
          submitLabel="Submit lead"
          onPrevious={handlePrevious}
          onNext={handleNext}
          onSubmit={handleSubmit}
        />
      </SubmitBar>
    </div>
  );
};

export default PosColdCallForm;
