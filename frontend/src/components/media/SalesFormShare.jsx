import React, { useState } from 'react';
import { departmentApi } from '../../services/departments';

const previewOnly = window.location.protocol !== 'https:' ||
  ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

export default function SalesFormShare({ project, category, token }) {
  const [url, setUrl] = useState('');
  const [linkCategory, setLinkCategory] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const copyLink = async () => {
    setBusy(true);
    setMessage('');
    try {
      const result = await departmentApi.createSalesFormLink(token, {
        projectCode: project.code, categoryId: category.id,
      });
      const { key, categoryId, categoryLabel } = result.data;
      const link = new URL('/f/' + key, window.location.origin).href;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const { data } = await departmentApi.getPublicSalesForm(key, controller.signal)
        .finally(() => clearTimeout(timeout));
      if (data.project?.code !== project.code || data.categoryId !== categoryId || !data.questions?.length) {
        throw new Error('This form is not ready to share. Check its project and questions.');
      }
      setUrl(link);
      setLinkCategory(categoryLabel);
      if (previewOnly) {
        setMessage('Local preview only. Open Sales Query on the public HTTPS portal to copy a link for customers.');
        return;
      }
      // Each product + buyer category now has its own link, so a mismatch here
      // means a legacy single-form record was reused rather than a clash.
      const note = categoryId !== category.id
        ? ` This is the existing ${categoryLabel} form for this product.` : '';
      try {
        await navigator.clipboard.writeText(link);
        setMessage(`Link copied.${note}`);
      } catch {
        setMessage(`Select the link below and copy it manually.${note}`);
      }
    } catch (error) {
      setUrl('');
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
          <p className="text-xs text-teal-800 dark:text-teal-200">{project.name} · {linkCategory || category.label}. One public link per product and buyer category. The first creator receives submissions.</p>
        </div>
        <button type="button" disabled={busy} onClick={copyLink}
          className="flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          <span className="material-symbols-outlined text-lg">link</span>{busy ? 'Checking…' : previewOnly ? 'Check local form' : 'Copy form link'}
        </button>
      </div>
      {previewOnly && (
        <a className="text-sm font-semibold text-teal-800 underline dark:text-teal-100"
          href="https://superadminportal.yarrowtech.in/sales/query" target="_blank" rel="noreferrer">
          Open the public Sales Portal to share with customers
        </a>
      )}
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
