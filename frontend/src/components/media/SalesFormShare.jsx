import React, { useState } from 'react';
import { departmentApi } from '../../services/departments';

export default function SalesFormShare({ project, category, token }) {
  const [url, setUrl] = useState('');
  const [linkCategory, setLinkCategory] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const copyLink = async () => {
    setBusy(true);
    setMessage('');
    try {
      let link = url;
      if (!link) {
        const result = await departmentApi.createSalesFormLink(token, {
          projectCode: project.code, categoryId: category.id,
        });
        link = new URL('/f/' + result.data.key, window.location.origin).href;
        setUrl(link);
        setLinkCategory(result.data.categoryLabel);
        if (result.data.categoryId !== category.id) {
          setMessage(`This project already has a ${result.data.categoryLabel} form. Copy again to share that form.`);
          return;
        }
      }
      try {
        await navigator.clipboard.writeText(link);
        setMessage('Link copied');
      } catch {
        setMessage('Select the link below and copy it manually.');
      }
    } catch (error) {
      setMessage(error.message || 'Could not create the link. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-800 dark:bg-teal-950">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-teal-950 dark:text-teal-100">Share questionnaire</h3>
          <p className="text-xs text-teal-800 dark:text-teal-200">{project.name} · {linkCategory || category.label}. One public link per project. The first creator receives submissions.</p>
        </div>
        <button type="button" disabled={busy} onClick={copyLink}
          className="flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          <span className="material-symbols-outlined text-lg">link</span>{busy ? 'Preparing…' : 'Copy form link'}
        </button>
      </div>
      <p role="status" className="text-xs font-semibold text-teal-900 dark:text-teal-100">{message}</p>
      {url && (
        <div className="mt-3 flex items-center gap-3">
          <input aria-label="Public questionnaire link" readOnly value={url} onFocus={e => e.target.select()}
            className="min-w-0 flex-1 rounded-lg border border-teal-200 bg-white p-2 text-xs text-neutral-800" />
          <a className="text-sm font-semibold text-teal-800 underline dark:text-teal-100" href={url} target="_blank" rel="noreferrer">Preview</a>
        </div>
      )}
    </section>
  );
}
