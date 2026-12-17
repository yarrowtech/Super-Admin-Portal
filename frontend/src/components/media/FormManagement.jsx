import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { departmentApi } from '../../services/departments';
import { CANONICAL_PROJECTS } from '../../config/projectNames';
import { formatDate, projectDisplay } from './salesSubmissionUtils';
import useSalesRevision from '../../hooks/useSalesRevision';
import AdminSalesQuestionManager from '../admin/AdminSalesQuestionManager';
import { BUYER_CATEGORIES } from './SalesQueryPage';

const sections = [
  ['forms', 'Forms', 'description'], ['submissions', 'Submissions', 'inbox'],
  ['analytics', 'Form Analytics', 'bar_chart'], ['visitors', 'Visitor Analytics', 'groups'],
  ['funnel', 'Conversion Funnel', 'filter_alt'], ['activity', 'User Activity', 'history'],
  ['reports', 'Reports & Export', 'download'],
];
const panel = 'rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900';
const control = 'rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900';
const percent = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '—';
const columns = ['Project', 'Forms', 'Submissions', 'Public', 'Team', 'Visits', 'Started', 'Completed', 'Conversion', 'Latest response'];
const summaryRow = f => [f.name, f.category || '—', f.total, f.shared, f.total - f.shared, f.views, f.starts, f.completions,
  percent(f.completions, f.views), formatDate(f.latest)];

function Table({ headers, rows }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-neutral-500">No records for this selection.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-sm tabular-nums">
        <thead className="bg-neutral-50 text-xs text-neutral-500 dark:bg-neutral-800 dark:text-neutral-300">
          <tr>{headers.map(h => <th className="px-3 py-3" key={h}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {rows.map((row, i) => <tr key={i}>{row.map((value, j) =>
            <td key={j} className="px-3 py-3 first:font-semibold">{value ?? '—'}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

function download(name, rows) {
  const cell = value => {
    const text = String(value ?? '');
    const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const csv = rows.map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name + '-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Reports({ token, project, days, forms, daily }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const exportResponses = async () => {
    setBusy(true);
    setError('');
    try {
      const records = new Map();
      let page = 1;
      let total;
      do {
        const { data } = await departmentApi.getSalesQueries(token, { project, days, scope: 'all', page, limit: 500 });
        total = data.total;
        for (const row of data.queries) records.set(row._id, row);
        if (!data.queries.length) break;
        page++;
      } while (records.size < total);
      if (records.size !== total) throw new Error('Records changed during export. Please try again.');
      download('sales-responses', [
        ['Reference', 'Submitted (UTC)', 'Project', 'Buyer category', 'Source', 'Sales owner', 'Business', 'Buyer', 'Phone',
          'Email', 'City', 'State', 'Location', 'Website', 'GST', 'Business type', 'Product categories', 'Rating',
          'MOQ', 'Price range', 'Lead time', 'Payment terms', 'Brands', 'Online collaboration', 'Answers', 'Notes'],
        ...Array.from(records.values(), r => [
          r.submissionRef || r._id, r.createdAt, projectDisplay(r), r.buyerCategory, r.viaPublicForm ? 'Public' : 'Team',
          r.submittedBy?.email, r.businessName, r.buyerName, r.phones?.join(', ') || r.phone, r.email, r.city, r.state,
          r.location, r.website, r.gstNumber, r.businessType, r.productCategories?.join(', ') || r.productCategory,
          r.qualityRating, r.moq, r.priceRange, r.leadTime, r.paymentTerms, r.brandNames?.join(', '), r.onlineCollaboration,
          r.answers?.map(a => a.question + ' — ' + a.answer).join('\n'), r.notes,
        ]),
      ]);
    } catch (err) { setError(err.message || 'Export failed. Please retry.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <p className="text-sm">Download CSV files for the selected project and period. The responses file includes buyer contact details.</p>
      <div className="flex flex-wrap gap-3">
        <button className={control} onClick={exportResponses} disabled={busy}>{busy ? 'Preparing…' : 'Download all responses'}</button>
        <button className={control} onClick={() => download('form-summary', [columns, ...forms.map(summaryRow)])}>Form summary</button>
        <button className={control} onClick={() => download('daily-traffic', [['Date (IST)', 'Visits', 'Started', 'Completed'],
          ...daily.map(d => [d._id, d.views, d.starts, d.completions])])}>Traffic · latest 30 active days</button>
      </div>
      {error && <p role="alert" className="text-red-600">{error}</p>}
      <Table headers={columns} rows={forms.map(summaryRow)} />
    </div>
  );
}

/**
 * One row of CRUD for a single public link. A product may now carry several —
 * EFNBMMS has a Vendor form and a Restaurant form — so each is edited, revoked
 * or reissued on its own rather than through a single per-project control.
 */
function LinkRow({ link, token, owners, refresh, onMessage }) {
  const [category, setCategory] = useState(link.categoryId);
  const [busy, setBusy] = useState(false);
  const act = async (fn, done) => {
    setBusy(true);
    onMessage('');
    try {
      await fn();
      onMessage(done);
      refresh();
    } catch (err) {
      onMessage(err.message || 'Could not update the form.');
    } finally { setBusy(false); }
  };
  const remove = () => {
    if (!window.confirm(
      `Revoke the ${link.category} link for this product?\n\n`
      + 'The public URL stops working immediately. Submissions already received are kept.',
    )) return;
    act(() => departmentApi.deleteSalesFormLink(token, link.id), 'Link revoked.');
  };
  const regenerate = () => {
    if (!window.confirm('Issue a new URL? The current link stops working at once.')) return;
    act(() => departmentApi.regenerateSalesFormKey(token, link.id), 'New link issued. Share the updated URL.');
  };
  return (
    <div className="rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold">{link.category || link.categoryId}</p>
          <p className="truncate font-mono text-xs text-neutral-500">/f/{link.key}</p>
        </div>
        <a className="text-sm font-bold text-[var(--portal-accent)] underline" href={'/f/' + link.key} target="_blank" rel="noreferrer">Open</a>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select disabled={busy} className={control} value={category} onChange={e => setCategory(e.target.value)}>
          {BUYER_CATEGORIES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <button type="button" disabled={busy || category === link.categoryId}
          onClick={() => act(() => departmentApi.updateSalesForm(token, link.id, category), 'Buyer category saved.')}
          className="rounded-lg bg-[var(--portal-accent)] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
          Save category
        </button>
        {owners.length > 0 && (
          <select disabled={busy} className={control} defaultValue=""
            onChange={e => e.target.value && act(
              () => departmentApi.reassignSalesFormOwner(token, link.id, e.target.value), 'Owner reassigned.',
            )}>
            <option value="">Reassign owner…</option>
            {owners.map(u => (
              <option key={u._id} value={u._id}>
                {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
              </option>
            ))}
          </select>
        )}
        <button type="button" disabled={busy} onClick={regenerate} className={control + ' text-xs font-bold'}>
          Regenerate link
        </button>
        <button type="button" disabled={busy} onClick={remove}
          className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-600 disabled:opacity-50 dark:border-red-900">
          Revoke
        </button>
      </div>
      <p className="mt-2 text-xs text-neutral-500">Owner · {link.owner}</p>
    </div>
  );
}

function EditForm({ form, token, onClose, refresh }) {
  const [message, setMessage] = useState('');
  const [owners, setOwners] = useState([]);
  useEffect(() => {
    let live = true;
    departmentApi.formOwnerOptions(token).then(rows => { if (live) setOwners(rows); });
    return () => { live = false; };
  }, [token]);

  // Each report row is now exactly one public link, so this edits that link.
  const links = form.key
    ? [{ id: form.id || form.code, key: form.key, categoryId: form.categoryId, category: form.category, owner: form.owner }]
    : [];

  return (
    <section className={panel + ' space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className={control} onClick={onClose}>← Back to forms</button>
        <h2 className="text-lg font-bold">Edit Form · {form.name}</h2>
      </div>
      <div className="space-y-3">
        <h3 className="text-sm font-bold">Public links</h3>
        {links.length === 0
          ? <p className="text-sm text-neutral-500">No public link yet. Create one from Sales Query → Share questionnaire.</p>
          : links.map(link => (
            <LinkRow key={link.id} link={link} token={token} owners={owners} refresh={refresh} onMessage={setMessage} />
          ))}
        <p role="status" className="text-sm font-semibold">{message}</p>
      </div>
      <AdminSalesQuestionManager token={token} fixedProject={form} />
    </section>
  );
}

function Insights({ tab, data, token, project, days, refresh }) {
  const { forms, sessions, devices, daily, activity } = data;
  const [editing, setEditing] = useState(null);
  // Matched on link id, not project code: a product may now have several rows
  // (EFNBMMS has Vendor and Restaurant) and they must not be interchangeable.
  if (tab === 'forms' && editing && forms.some(f => (f.id || f.code) === (editing.id || editing.code) && f.canEdit)) {
    return <EditForm form={editing} token={token} refresh={refresh} onClose={() => setEditing(null)} />;
  }
  const sum = key => forms.reduce((n, row) => n + row[key], 0);
  const views = sum('views'), starts = sum('starts'), completed = sum('completions');
  const metrics = [['Responses', sum('total')], ['Public responses', sum('shared')], ['Visits', views],
    ['Visitor sessions', sessions], ['Conversion', percent(completed, views)]];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {metrics.map(([label, value]) => <div key={label} className={panel}>
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-300">{label}</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--portal-accent)]">{value}</div>
        </div>)}
      </div>
      <section className={panel + ' space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">{sections.find(s => s[0] === tab)[1]}</h2>
          {tab === 'forms' && <Link className="rounded-lg bg-[var(--portal-accent)] px-3 py-2 text-sm font-bold text-white" to="/sales/query">Create or share form</Link>}
        </div>
        {tab === 'forms' && <Table headers={['Project', 'Actions', 'Buyer category', 'Owner', 'Responses', 'Latest response', 'Public form']}
          rows={forms.map(f => [f.name, f.key && f.canEdit
            ? <button type="button" onClick={() => setEditing(f)} className="rounded-lg bg-[var(--portal-accent-soft)] px-3 py-2 text-xs font-bold text-[var(--portal-accent)]">Edit Form</button>
            : 'View only', f.category, f.owner, f.total, formatDate(f.latest),
            f.key ? <a className="font-semibold text-[var(--portal-accent)] underline" href={'/f/' + f.key} target="_blank" rel="noreferrer">/f/{f.key}</a> : 'No link'])} />}
        {tab === 'analytics' && <Table headers={columns} rows={forms.map(summaryRow)} />}
        {tab === 'visitors' && <>
          <p className="text-sm">Sessions count anonymous browser tabs. Device groups use screen width. Reloading adds a visit.</p>
          <Table headers={['Device', 'Visits', 'Completed', 'Conversion']}
            rows={devices.map(d => [d._id, d.views, d.completions, percent(d.completions, d.views)])} />
          <h3 className="text-sm font-semibold">Latest 30 active days</h3>
          <Table headers={['Date (IST)', 'Visits', 'Started', 'Completed']}
            rows={daily.map(d => [d._id, d.views, d.starts, d.completions])} />
        </>}
        {tab === 'funnel' && <>
          {[['Opened', views, views], ['Started', starts, views], ['Submitted', completed, starts]].map(([label, n, previous]) =>
            <div key={label}>
              <div className="mb-2 flex justify-between gap-3 text-sm"><strong>{label} · {n}</strong>
                <span>{percent(n, views)} of visits{label !== 'Opened' && ' · ' + (previous - n) + ' dropped off'}</span></div>
              <div className="h-5 overflow-hidden rounded bg-neutral-100 dark:bg-neutral-800">
                <div className="h-full rounded bg-[var(--portal-accent)]" style={{ width: views ? percent(n, views) : '0%' }} />
              </div>
            </div>)}
          <p className="text-xs text-neutral-500">A start is the first form interaction. A completion requires a saved response.</p>
        </>}
        {tab === 'activity' && <Table headers={['Time', 'User or source', 'Activity', 'Project', 'Buyer or device']}
          rows={activity.map(a => [formatDate(a.time), a.user, a.action, a.project, a.detail])} />}
        {tab === 'reports' && <Reports {...{ token, project, days, forms, daily }} />}
        <p className="text-xs text-neutral-500 dark:text-neutral-400">Response totals include historical submissions. Conversion counts completed public visits divided by tracked visits opened in this period.</p>
      </section>
    </div>
  );
}

export default function FormManagement({ token, children }) {
  const [params, setParams] = useSearchParams();
  const tab = sections.find(s => s[0] === params.get('tab'))?.[0] || 'submissions';
  const project = params.get('project') || '';
  const days = params.get('days') || '';
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const scope = project + ':' + days;
  const change = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };
  const needsReport = tab !== 'submissions';
  const [revision, refresh] = useSalesRevision(token, needsReport);
  useEffect(() => {
    if (!needsReport || !token) return;
    let active = true;
    setError('');
    departmentApi.salesFormReport(token, { project, days })
      .then(({ data }) => { if (active) setResult({ data, scope }); })
      .catch(err => { if (active) setError(err.message || 'Could not load form data.'); });
    return () => { active = false; };
  }, [token, project, days, revision, needsReport, scope]);
  return (
    <div className="space-y-4 text-neutral-900 dark:text-neutral-100">
      <div className={panel}>
        <nav aria-label="Form Management" className="flex flex-wrap gap-1">
          {sections.map(([id, label, icon]) => (
            <button key={id} aria-current={id === tab ? 'page' : undefined} onClick={() => change('tab', id)}
              className={'flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ' +
                (id === tab ? 'bg-[var(--portal-accent)] text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800')}>
              <span aria-hidden="true" className="material-symbols-outlined text-lg">{icon}</span>{label}
            </button>
          ))}
        </nav>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
          <select className={control} aria-label="Project" value={project} onChange={e => change('project', e.target.value)}>
            <option value="">All projects</option>
            {CANONICAL_PROJECTS.map(p => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
          <select className={control} aria-label="Reporting period" value={days} onChange={e => change('days', e.target.value)}>
            <option value="">All time</option>
            {[7, 30, 90].map(n => <option value={n} key={n}>Last {n} days</option>)}
          </select>
        </div>
      </div>
      {!needsReport ? children(project, days, revision) : error ? <p role="alert">{error}</p> : result?.scope === scope
        ? <Insights key={tab + scope} {...{ tab, token, project, days, refresh }} data={result.data} />
        : <p role="status">Loading form data…</p>}
    </div>
  );
}
