import React, { useEffect, useMemo, useRef, useState } from 'react';
import { departmentApi } from '../../services/departments';
import { useSalesQuestions, SectionQuestions } from './SalesQuestions';
import { sectionQuestions, hasAnswer } from './salesSubmissionUtils';
import { loadDraft, clearDraft, useDraftAutosave, relativeSavedLabel } from './useDraftAutosave';
import { INP, INP_ERROR, Field, FieldError, SectionCard, DraftBadge, SubmitBar, FormStepper, StepNav } from './salesFormUi';

// Every section the SalesQuestion model allows. Admins file questions under any
// of these, so the form must render them all — rendering only a subset would
// leave a required question invisible and the submit button permanently locked.
const QUESTION_SECTIONS = [
  { id: 'general', label: 'General Information', short: 'General', icon: 'info', description: 'Background on the buyer and how they operate.' },
  { id: 'products', label: 'Product & Quality', short: 'Products', icon: 'inventory_2', description: 'What they deal in and the quality they expect.' },
  { id: 'commercial', label: 'Commercial Details', short: 'Commercial', icon: 'payments', description: 'Pricing, volumes and payment expectations.' },
  { id: 'brand', label: 'Brand & Collaboration', short: 'Brand', icon: 'storefront', description: 'Brand presence and how they want to work with us.' },
  { id: 'assessment', label: 'Sales Assessment', short: 'Assessment', icon: 'quiz', description: 'Qualification questions for this product.' },
];

const emptyGenericForm = { buyerName: '', businessName: '', phone: '', email: '', location: '', city: '', state: '', notes: '' };

const DETAIL_FIELDS = [
  { id: 'buyerName', label: 'Buyer / Contact Name *', icon: 'person', placeholder: 'Full name', required: true },
  { id: 'businessName', label: 'Business / Shop Name', icon: 'storefront', placeholder: 'Business name' },
  { id: 'phone', label: 'Phone Number', icon: 'call', placeholder: '10-digit mobile', type: 'tel' },
  { id: 'email', label: 'Email', icon: 'mail', placeholder: 'buyer@company.com', type: 'email' },
  { id: 'location', label: 'Location / Address', icon: 'location_on', placeholder: 'Full address', wide: true },
  { id: 'city', label: 'City', icon: 'location_city', placeholder: 'City' },
  { id: 'state', label: 'State', icon: 'map', placeholder: 'State' },
];

const ReviewRow = ({ label, value }) => (
  <div className="grid grid-cols-1 gap-0.5 border-b border-neutral-100 py-2.5 last:border-0 dark:border-neutral-800 sm:grid-cols-[1fr_1fr] sm:gap-4">
    <dt className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">{label}</dt>
    <dd className={`text-sm ${value ? 'font-semibold text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'}`}>
      {value || 'Not answered'}
    </dd>
  </div>
);

const GenericQuestionForm = ({ token, project, projects = [], category, userId, onSubmitted, onProgress, sharedForm }) => {
  const draftKey = sharedForm ? null : `salesQueryDraft:generic:${userId || 'anon'}:${project.code}:${category.id}`;
  const draft = useMemo(() => loadDraft(draftKey), [draftKey]);

  const [form, setForm] = useState(() => ({ ...emptyGenericForm, ...(draft?.value?.form || {}) }));
  const { questions, questionsLoading, editor } = useSalesQuestions(token, project, sharedForm);
  const [answers, setAnswers] = useState(() => draft?.value?.answers || {});
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [draftDismissed, setDraftDismissed] = useState(false);
  const submittedRef = useRef(false);
  const topRef = useRef(null);

  const savedAt = useDraftAutosave(draftKey, { form, answers }, !submitting);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev));
  };

  // Steps are derived from the question data: a product with no "commercial"
  // questions simply has no commercial step, so the wizard adapts per product.
  const steps = useMemo(() => {
    const active = QUESTION_SECTIONS
      .filter((section) => sectionQuestions(questions, section.id).length > 0)
      .map((section) => ({ ...section, kind: 'questions' }));
    return [
      { id: 'details', short: 'Buyer', label: 'Buyer Details', icon: 'contact_page', kind: 'details' },
      ...active,
      { id: 'review', short: 'Review', label: 'Review before submitting', icon: 'fact_check', kind: 'review' },
    ];
  }, [questions]);

  // Questions can load after the first render; keep the cursor inside the list.
  useEffect(() => { setStep((s) => Math.min(s, steps.length - 1)); }, [steps.length]);

  const questionOffset = useMemo(() => {
    const map = {};
    let running = 0;
    QUESTION_SECTIONS.forEach((section) => {
      map[section.id] = running;
      running += sectionQuestions(questions, section.id).length;
    });
    return map;
  }, [questions]);

  const answeredCount = useMemo(
    () => questions.filter((q) => hasAnswer(answers[q._id])).length,
    [questions, answers]
  );

  const filledDetails = useMemo(
    () => DETAIL_FIELDS.filter((f) => form[f.id].trim()).length + (form.notes.trim() ? 1 : 0),
    [form]
  );
  const totalFields = DETAIL_FIELDS.length + 1 + questions.length;
  const filledCount = filledDetails + answeredCount;
  const overallFillPct = totalFields > 0 ? Math.round((filledCount / totalFields) * 100) : 0;

  useEffect(() => { onProgress?.(overallFillPct); }, [overallFillPct, onProgress]);

  const validateStep = (index) => {
    const target = steps[index];
    if (!target) return true;
    const next = {};
    if (target.kind === 'details') {
      if (!form.buyerName.trim()) next.buyerName = 'This field is required.';
      if (form.phone.trim() && form.phone.trim().length < 10) next.phone = 'Enter a 10-digit mobile number.';
      if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    } else if (target.kind === 'questions') {
      sectionQuestions(questions, target.id).forEach((q) => {
        if (!hasAnswer(answers[q._id])) next[q._id] = 'Please record an answer.';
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
    goTo(Math.min(step + 1, steps.length - 1));
  };
  const handlePrevious = () => goTo(Math.max(step - 1, 0));

  const handleSubmit = async () => {
    if (submitting || submittedRef.current) return;
    // Re-validate every gated step: the stepper allows jumping back, so being on
    // the review step is not proof that the earlier steps still pass.
    for (let i = 0; i < steps.length - 1; i += 1) {
      if (!validateStep(i)) { goTo(i); return; }
    }
    setErrors({});
    submittedRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const fd = new FormData();
      fd.append('project', JSON.stringify({ code: project.code, name: project.name }));
      fd.append('projects', JSON.stringify(projects.length ? projects.map(({ code, name }) => ({ code, name })) : [{ code: project.code, name: project.name }]));
      fd.append('buyerCategory', category.label);
      fd.append('buyerName', form.buyerName.trim());
      fd.append('businessName', form.businessName.trim());
      fd.append('phone', form.phone.trim());
      fd.append('email', form.email.trim());
      fd.append('location', form.location.trim());
      fd.append('city', form.city.trim());
      fd.append('state', form.state.trim());
      fd.append('notes', form.notes.trim());
      fd.append('answers', JSON.stringify(
        questions
          .map((q) => ({ question: q.question, answer: String(answers[q._id] ?? '').trim() }))
          // The answers sub-schema requires both fields; drop blanks rather than
          // letting Mongoose reject the whole submission.
          .filter((row) => row.question && row.answer)
      ));

      const receipt = sharedForm
        ? await departmentApi.submitPublicSalesForm(sharedForm.key, fd, sharedForm.visit)
        : await departmentApi.createSalesQuery(token, fd);
      clearDraft(draftKey);
      onSubmitted(receipt);
    } catch (err) {
      submittedRef.current = false;
      setSubmitError(err?.message || 'Failed to submit questionnaire.');
    } finally {
      setSubmitting(false);
    }
  };

  const discardDraft = () => {
    clearDraft(draftKey);
    setForm(emptyGenericForm);
    setAnswers({});
    setErrors({});
    setStep(0);
    setFurthest(0);
    setDraftDismissed(true);
  };

  const current = steps[step] || steps[0];

  if (questionsLoading) {
    return (
      <div className="sales-questionnaire mx-auto w-full max-w-3xl">
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900" style={{ animationDelay: `${i * 100}ms` }}>
              <div className="mb-4 h-4 w-1/3 rounded bg-neutral-200 dark:bg-neutral-800" />
              <div className="space-y-2">
                <div className="h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800" />
                <div className="h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="sales-questionnaire mx-auto w-full max-w-3xl pb-24" ref={topRef}>
      {editor}

      <div className="mb-5 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--portal-accent-soft)]">
              <span className="material-symbols-outlined text-[20px] text-[var(--portal-accent)]">{category.icon || 'storefront'}</span>
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-neutral-900 dark:text-neutral-100">
                {project.name} <span className="text-neutral-300 dark:text-neutral-700">&middot;</span> {category.label}
              </p>
              <p className="text-[11px] font-semibold text-neutral-400">
                Buyer field questionnaire &middot; Step {step + 1} of {steps.length}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-black text-[var(--portal-accent)]">{overallFillPct}% filled</span>
            <DraftBadge visible={!draftDismissed} savedAt={savedAt} relativeSavedLabel={relativeSavedLabel} onDiscard={discardDraft} />
          </div>
        </div>
        <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800">
          <div
            className="h-full rounded-r-full bg-[var(--portal-accent)] transition-all duration-500 ease-out"
            style={{ width: `${Math.round(((step + 1) / steps.length) * 100)}%` }}
          />
        </div>
      </div>

      <FormStepper steps={steps} index={step} furthest={furthest} onJump={goTo} />

      {current.kind === 'details' && (
        <SectionCard section={{ label: current.label, icon: current.icon }}>
          <p className="-mt-2 mb-5 text-xs text-neutral-500 dark:text-neutral-400">
            Capture who you are speaking with before starting the questionnaire.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DETAIL_FIELDS.map((field) => (
              <div key={field.id} className={`space-y-1.5 ${field.wide ? 'sm:col-span-2' : ''}`}>
                <Field label={field.label} icon={field.icon}>
                  <input
                    type={field.type || 'text'}
                    className={`${INP} ${errors[field.id] ? INP_ERROR : ''}`}
                    placeholder={field.placeholder}
                    maxLength={field.id === 'phone' ? 10 : undefined}
                    value={form[field.id]}
                    onChange={(e) => setField(
                      field.id,
                      field.id === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value,
                    )}
                  />
                </Field>
                <FieldError message={errors[field.id]} />
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {current.kind === 'questions' && (
        <SectionCard
          section={{ label: current.label, icon: current.icon }}
          right={
            <span className="text-[11px] font-bold text-neutral-400">
              {sectionQuestions(questions, current.id).filter((q) => hasAnswer(answers[q._id])).length}
              /{sectionQuestions(questions, current.id).length} answered
            </span>
          }
        >
          <p className="-mt-2 mb-5 text-xs text-neutral-500 dark:text-neutral-400">{current.description}</p>
          <SectionQuestions
            section={current.id}
            questions={questions}
            answers={answers}
            setAnswers={setAnswers}
            errors={errors}
            startIndex={questionOffset[current.id] || 0}
          />
          {current.id === 'assessment' && (
            <div className="mt-6 space-y-1.5 border-t border-neutral-100 pt-5 dark:border-neutral-800">
              <label className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">Additional Notes</label>
              <textarea
                placeholder="Any other observations from the visit"
                value={form.notes}
                onChange={(e) => setField('notes', e.target.value)}
                rows={3}
                className={`${INP} resize-none`}
              />
            </div>
          )}
        </SectionCard>
      )}

      {current.kind === 'review' && (
        <SectionCard section={{ label: current.label, icon: current.icon }}>
          <p className="-mt-2 mb-5 text-xs text-neutral-500 dark:text-neutral-400">
            Check every answer, then submit. Use the steps above to correct anything.
          </p>
          {questions.length === 0 && (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-200">
              No assessment questions are configured for {project.name} yet. The buyer details below will still be saved.
            </div>
          )}
          <div className="space-y-5">
            <div>
              <h4 className="mb-1 text-xs font-black uppercase tracking-wide text-[var(--portal-accent)]">Buyer Details</h4>
              <dl>
                {DETAIL_FIELDS.map((f) => (
                  <ReviewRow key={f.id} label={f.label.replace(' *', '')} value={form[f.id].trim()} />
                ))}
                <ReviewRow label="Additional Notes" value={form.notes.trim()} />
              </dl>
            </div>
            {QUESTION_SECTIONS.map((section) => {
              const rows = sectionQuestions(questions, section.id);
              if (!rows.length) return null;
              return (
                <div key={section.id}>
                  <h4 className="mb-1 text-xs font-black uppercase tracking-wide text-[var(--portal-accent)]">{section.label}</h4>
                  <dl>
                    {rows.map((q) => (
                      <ReviewRow key={q._id} label={q.question} value={String(answers[q._id] ?? '').replace(/^Others:\s*/i, '').trim()} />
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>
        </SectionCard>
      )}

      {submitError && (
        <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {submitError}
        </div>
      )}

      <SubmitBar
        hint={
          // Only the question steps have a meaningful answered count; on the
          // buyer and review steps it would read a confusing "0/14".
          current.kind === 'questions'
            ? `${answeredCount}/${questions.length} questions answered · Step ${step + 1} of ${steps.length}`
            : `${current.label} · Step ${step + 1} of ${steps.length}`
        }
      >
        <StepNav
          step={step}
          total={steps.length}
          submitting={submitting}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onSubmit={handleSubmit}
        />
      </SubmitBar>
    </div>
  );
};

export default GenericQuestionForm;
