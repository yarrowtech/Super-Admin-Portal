import React, { useCallback, useEffect, useState } from 'react';
import { departmentApi } from '../../services/departments';
import { PRODUCT_CATEGORY_GROUPS } from './productCategoryOptions';
import AdminSalesQuestionManager from '../admin/AdminSalesQuestionManager';
import { INP } from './salesFormUi';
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

export const hasAnswer = value => Boolean(value?.trim()) && !/^Others:\s*$/i.test(value);

export function SectionQuestions({ section, questions, answers, setAnswers }) {
  const rows = questions.filter(q => (q.section || 'assessment') === section);
  if (!rows.length) return null;
  return (
    <div className="divide-y divide-neutral-200 dark:divide-neutral-700">
      {rows.map((q, index) => {
        const value = answers[q._id] || '';
        const options = [...new Set((q.options || []).map(o => o.trim()).filter(o => o && !/^others?$/i.test(o)))];
        const update = answer => setAnswers(prev => ({ ...prev, [q._id]: answer }));
        const other = value.startsWith('Others: ');
        const allowOther = section === 'assessment' || section === 'products';
        return (
          <div key={q._id} className="py-5">
            <fieldset>
              <legend className="mb-3 text-base font-semibold leading-6 text-neutral-900 dark:text-neutral-100">
                <span className="mr-2 text-teal-700 dark:text-teal-300">{index + 1}.</span>{q.question}
              </legend>
              <div className="flex flex-wrap gap-2">
                {options.map(option => <button key={option} type="button" className="sales-choice"
                  aria-pressed={value === option} onClick={() => update(option)}>{option}</button>)}
                {!options.length && allowOther && <button type="button" className="sales-choice"
                  aria-pressed={!other} onClick={() => { if (other) update(value.slice(8)); }}>Write an answer</button>}
                {allowOther && <button type="button" className="sales-choice" aria-pressed={other}
                  onClick={() => update(other ? '' : 'Others: ' + (options.length ? '' : value))}>Others</button>}
              </div>
              {(other || !options.length) && <textarea rows={2} className={INP + ' mt-3'} aria-label={q.question}
                placeholder={other ? 'Please specify your answer' : 'Enter your answer'}
                value={other ? value.slice(8) : value}
                onChange={e => update((other ? 'Others: ' : '') + e.target.value)} />}
            </fieldset>
          </div>
        );
      })}
    </div>
  );
}
