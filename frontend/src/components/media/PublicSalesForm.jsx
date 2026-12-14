import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { departmentApi } from '../../services/departments';
import { BUYER_CATEGORIES } from './SalesQueryPage';
import GenericQuestionForm from './GenericQuestionForm';
import VendorQuestionnaireForm from './VendorQuestionnaireForm';

export default function PublicSalesForm() {
  const { formKey } = useParams();
  return <Questionnaire key={formKey} formKey={formKey} />;
}

function Questionnaire({ formKey }) {
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState('Loading questionnaire…');
  useEffect(() => {
    let active = true;
    departmentApi.getPublicSalesForm(formKey).then(({ data }) => {
      if (!active) return;
      const category = BUYER_CATEGORIES.find(item => item.id === data.categoryId);
      if (!category) throw new Error();
      setForm({ ...data, category, key: formKey });
      setMessage('');
    }).catch(() => {
      if (active) setMessage('Unable to open this questionnaire. Please check the link or ask the sender for a new one.');
    });
    return () => { active = false; };
  }, [formKey]);

  const Form = form?.project.code === 'ERMS' ? VendorQuestionnaireForm : GenericQuestionForm;
  return (
    <main className="min-h-screen bg-neutral-50 px-3 py-6 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100"
      style={{ '--portal-accent': '#0f766e', '--portal-accent-soft': '#ccfbf1' }}>
      <section className="mx-auto max-w-4xl rounded-2xl border-t-4 border-teal-700 bg-white p-4 shadow-sm sm:p-7 dark:bg-neutral-900">
        <h1 className="mb-5 text-xl font-bold">Sales questionnaire</h1>
        {message ? <p role="status">{message}</p> : (
          <>
            <dl className="mb-6 grid grid-cols-2 gap-3 rounded-xl bg-teal-50 p-4 text-teal-900">
              <div><dt className="text-xs">1 · Product</dt><dd className="font-bold">{form.project.name}</dd></div>
              <div><dt className="text-xs">2 · Buyer category</dt><dd className="font-bold">{form.category.label}</dd></div>
            </dl>
            <Form project={form.project} projects={[form.project]} category={form.category} sharedForm={form}
              onSubmitted={receipt => setMessage(`Thank you. Your response was saved. Reference ${receipt.submissionRef}`)} />
          </>
        )}
      </section>
    </main>
  );
}
