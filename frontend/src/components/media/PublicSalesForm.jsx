import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { departmentApi } from '../../services/departments';
import { BUYER_CATEGORIES } from './SalesQueryPage';
import GenericQuestionForm from './GenericQuestionForm';
import PosColdCallForm from './PosColdCallForm';
import VendorQuestionnaireForm from './VendorQuestionnaireForm';

function beginVisit(key) {
  if (!window.crypto?.randomUUID) return null;
  let sessionId = crypto.randomUUID();
  try {
    sessionId = sessionStorage.getItem('salesFormSession') || sessionId;
    sessionStorage.setItem('salesFormSession', sessionId);
  } catch { /* Private browser storage may be disabled. */ }
  const visit = { visitId: crypto.randomUUID(), sessionId,
    device: window.innerWidth < 640 ? 'Mobile' : window.innerWidth < 1024 ? 'Tablet' : 'Desktop' };
  departmentApi.salesFormVisit(key, visit, 'open').catch(() => {});
  return visit;
}

export default function PublicSalesForm() {
  const { formKey } = useParams();
  return <Questionnaire key={formKey} formKey={formKey} />;
}

function Questionnaire({ formKey }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const started = useRef(false);
  const start = () => {
    if (!form?.visit || started.current) return;
    started.current = true;
    departmentApi.salesFormVisit(formKey, form.visit, 'start').catch(() => {});
  };
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('Loading questionnaire…');
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    setFailed(false);
    setMessage('Loading questionnaire…');
    departmentApi.getPublicSalesForm(formKey, controller.signal).then(({ data }) => {
      if (!active) return;
      const category = BUYER_CATEGORIES.find(item => item.id === data.categoryId);
      if (!category || !data.project?.code || !data.questions?.length) throw new Error();
      // The questionnaire is already loaded, so it is rendered from whatever
      // URL the visitor arrived on. Tidying the address bar to the canonical
      // key is cosmetic and must never gate the form: a server returning a
      // stale or bare key once redirected working links onto a dead URL.
      // `replace` keeps the back button working, and the resolved key is what
      // submissions and visit tracking use.
      setForm({ ...data, category, key: data.key || formKey, visit: beginVisit(data.key || formKey) });
      if (data.key && data.key !== formKey) navigate('/f/' + data.key, { replace: true });
      setMessage('');
    }).catch(error => {
      if (!active) return;
      setFailed(true);
      setMessage(error.status === 404
        ? 'This project form is unavailable. Please confirm the link with the sender.'
        : 'We couldn’t load the form. Check your connection and try again.');
    }).finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [formKey, navigate, attempt]);

  const Form = form?.project.code === 'ERMS'
    ? VendorQuestionnaireForm
    : form?.project.code === 'EFNBMMS'
    ? PosColdCallForm
    : GenericQuestionForm;
  return (
    <main className="min-h-screen bg-neutral-50 px-3 py-6 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100"
      style={{ '--portal-accent': '#0f766e', '--portal-accent-soft': '#ccfbf1' }}>
      <section className="mx-auto max-w-4xl rounded-2xl border-t-4 border-teal-700 bg-white p-4 shadow-sm sm:p-7 dark:bg-neutral-900">
        <h1 className="mb-5 text-xl font-bold">Sales questionnaire</h1>
        {failed && <button type="button" className="mb-3 rounded-lg bg-teal-700 px-4 py-2 text-white" onClick={() => setAttempt(value => value + 1)}>Try again</button>}
        {message ? <p role="status">{message}</p> : (
          <>
            <dl className="mb-6 grid grid-cols-2 gap-3 rounded-xl bg-teal-50 p-4 text-teal-900">
              <div><dt className="text-xs">1 · Product</dt><dd className="font-bold">{form.project.name}</dd></div>
              <div><dt className="text-xs">2 · Buyer category</dt><dd className="font-bold">{form.category.label}</dd></div>
            </dl>
            <div onChangeCapture={start} onClickCapture={event => { if (event.target.closest('button')) start(); }}>
              <Form project={form.project} projects={[form.project]} category={form.category} sharedForm={form}
                onSubmitted={receipt => setMessage(`Thank you. Your response was saved. Reference ${receipt.submissionRef}`)} />
            </div>
          </>
        )}
      </section>
    </main>
  );
}
