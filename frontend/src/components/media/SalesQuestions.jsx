import React, { useCallback, useEffect, useState } from 'react';
import { departmentApi } from '../../services/departments';
import { PRODUCT_CATEGORY_GROUPS } from './productCategoryOptions';
import AdminSalesQuestionManager from '../admin/AdminSalesQuestionManager';
import { INP } from './salesFormUi';
import { sectionQuestions } from './salesSubmissionUtils';
import './salesQuestionnaire.css';

export function useSalesQuestions(token, project, sharedForm) {
  const [data, setData] = useState(sharedForm);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    if (!token || sharedForm) return;
    let active = true;
    setError('');
    departmentApi.getSalesQuestions(token, { projectCode: project.code })
      .then(result => { if (active) setData(result.data?.data || result.data); })
      .catch(() => { if (active) setError('Could not load the latest questions.'); });
    return () => { active = false; };
  }, [token, sharedForm, project.code, revision]);
  const questions = data?.questions || [];
  const editor = !sharedForm && data?.canEdit && (
    <details className="mb-5 rounded-xl border border-teal-200 bg-white dark:border-teal-800 dark:bg-neutral-900">
      <summary className="cursor-pointer px-4 py-3 font-semibold text-teal-800 dark:text-teal-200">Manage questions · {project.name}</summary>
      <div className="px-4 pb-4">
        <AdminSalesQuestionManager token={token} fixedProject={project} onChanged={refresh} />
      </div>
    </details>
  );
  return { questions, productGroups: data?.productGroups ?? PRODUCT_CATEGORY_GROUPS,
    questionsLoading: !data && !error,
    editor: <>{editor}{error && <p role="alert" className="mb-4 text-rose-600">{error} <button type="button" className="underline" onClick={refresh}>Retry</button></p>}</> };
}

export function SectionQuestions({ section, questions, answers, setAnswers, errors = {}, startIndex = 0 }) {
  const rows = sectionQuestions(questions, section);
  if (!rows.length) return null;
  return (
    <div className="space-y-6">
      {rows.map((q, index) => {
        const value = answers[q._id] || '';
        const options = [...new Set((q.options || []).map(o => o.trim()).filter(o => o && !/^others?$/i.test(o)))];
        const update = answer => setAnswers(prev => ({ ...prev, [q._id]: answer }));
        const other = value.startsWith('Others: ');
        const allowOther = section === 'assessment' || section === 'products';
        const error = errors[q._id];
        return (
          <div key={q._id}>
            <fieldset>
              <legend className="mb-3 flex items-start gap-2 text-sm font-semibold leading-5 text-neutral-800 dark:text-neutral-100">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--portal-accent-soft)] text-[10px] font-black text-[var(--portal-accent)]">
                  {startIndex + index + 1}
                </span>
                <span className="min-w-0 break-words">{q.question}</span>
              </legend>
              <div
                className={`grid grid-cols-1 gap-2 sm:grid-cols-2 ${
                  error ? 'rounded-xl ring-1 ring-rose-300 ring-offset-2 dark:ring-offset-neutral-900' : ''
                }`}
              >
                {options.map(option => {
                  const active = value === option;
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
                        type="radio"
                        name={q._id}
                        checked={active}
                        onChange={() => update(option)}
                        className="h-4 w-4 shrink-0 accent-[var(--portal-accent)]"
                      />
                      <span className="min-w-0 break-words">{option}</span>
                    </label>
                  );
                })}
                {allowOther && options.length > 0 && (
                  <label
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition ${
                      other
                        ? 'border-[var(--portal-accent)] bg-[var(--portal-accent-soft)] font-semibold text-neutral-900 dark:text-neutral-100'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={q._id}
                      checked={other}
                      onChange={() => update('Others: ')}
                      className="h-4 w-4 shrink-0 accent-[var(--portal-accent)]"
                    />
                    <span>Others</span>
                  </label>
                )}
              </div>
              {(other || !options.length) && (
                <textarea
                  rows={2}
                  className={`${INP} mt-3 resize-none`}
                  aria-label={q.question}
                  placeholder={other ? 'Please specify your answer' : 'Enter your answer'}
                  value={other ? value.slice(8) : value}
                  onChange={e => update((other ? 'Others: ' : '') + e.target.value)}
                />
              )}
              {error && <p className="mt-2 text-[11px] font-semibold text-rose-500">{error}</p>}
            </fieldset>
          </div>
        );
      })}
    </div>
  );
}
