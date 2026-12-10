import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { managerApi } from '../../services/manager';
import Button from '../common/Button';

const companyFields = [
  ['brandName', 'Brand name', 160],
  ['companyName', 'Official company name', 200],
  ['companyDetails', 'Company and product details', 3000, 'textarea'],
];
const technicalFields = [
  ['githubUrl', 'GitHub URL', 2000, 'url'],
  ['hostedUrl', 'Hosted application URL', 2000, 'url'],
  ['hostingDetails', 'Hosting and deployment details', 2000, 'textarea'],
];
const workStatuses = { planning: 'Planning', 'in-progress': 'In progress', 'on-hold': 'On hold', completed: 'Completed', cancelled: 'Cancelled' };
const milestoneStatuses = { pending: 'Pending', 'in-progress': 'In progress', completed: 'Completed', delayed: 'Delayed' };
const documents = [
  ['architecture', 'Project architecture'],
  ['srs', 'Software Requirements Specification (SRS)'],
  ['brs', 'Business Requirements Specification (BRS)'],
  ['frs', 'Functional Requirements Specification (FRS)'],
];
const emptyMilestone = { title: '', description: '', deadline: '', status: 'pending' };
const fieldClass = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--portal-accent)] focus:ring-2 focus:ring-[var(--portal-accent-soft)] dark:border-neutral-700 dark:bg-neutral-950';
const linkClass = 'break-all text-sm font-semibold text-[var(--portal-accent)] underline';

function FileControl({ kind, label, file, busy, onUpload, onDownload }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-3 py-3 dark:border-neutral-700">
      <span className="material-symbols-outlined shrink-0 rounded-lg bg-slate-100 p-2 text-[19px] text-slate-600 dark:bg-neutral-800 dark:text-neutral-300" aria-hidden="true">
        {kind === 'logo' ? 'image' : 'description'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        <p className="truncate text-xs text-slate-500 dark:text-neutral-400" title={file?.name}>{file?.name || 'No file uploaded'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {file && (
          <button type="button" aria-label={`Download ${label}`} title="Download" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-neutral-800" disabled={busy} onClick={() => onDownload(file.name)}>
            <span className="material-symbols-outlined block text-[19px]" aria-hidden="true">download</span>
          </button>
        )}
        <label className="relative">
          <input
            type="file"
            className="peer sr-only"
            aria-label={`${file ? 'Replace' : 'Upload'} ${label}`}
            accept={kind === 'logo' ? 'image/png,image/jpeg,image/webp' : '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt,.zip,.xlsx'}
            disabled={busy}
            onChange={(event) => {
              const selected = event.currentTarget.files[0];
              event.currentTarget.value = '';
              if (selected) onUpload(selected);
            }}
          />
          <span aria-hidden="true" className="inline-block cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--portal-accent)] peer-disabled:cursor-default peer-disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800">
            {file ? 'Replace' : 'Upload'}
          </span>
        </label>
      </div>
    </div>
  );
}

function ProfileFields({ fields, profile, onChange }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map(([name, label, maxLength, type = 'text']) => (
        <label key={name} className={type === 'textarea' ? 'text-sm sm:col-span-2' : 'min-w-0 text-sm'}>
          {label}
          {type === 'textarea' ? (
            <textarea rows={3} className={fieldClass} maxLength={maxLength} value={profile[name] || ''} onChange={(event) => onChange(name, event.target.value)} />
          ) : (
            <input type={type} className={fieldClass} maxLength={maxLength} value={profile[name] || ''} onChange={(event) => onChange(name, event.target.value)} />
          )}
        </label>
      ))}
    </div>
  );
}

const workFields = [['workNotes', 'Progress update, blockers, and next steps', 3000, 'textarea']];
const fieldsByView = {
  company: companyFields.map(([name]) => name),
  documents: technicalFields.map(([name]) => name),
  work: ['workStatus', 'workNotes'],
};

function WorkspaceProfileForm({ view, profile: savedProfile, projectName, initialStatus, sectionClass, fileControl, logoUrl, busy, saveProfile }) {
  const [edits, setEdits] = useState({});
  const profile = { ...savedProfile, ...edits };
  const onChange = (name, value) => setEdits((previous) => ({ ...previous, [name]: value }));
  const sectionFields = fieldsByView[view];
  if (!sectionFields) return null;

  const changes = Object.fromEntries(sectionFields.filter((name) => name in edits && edits[name] !== (savedProfile[name] || ''))
    .map((name) => [name, edits[name]]));
  const hasChanges = Object.keys(changes).length > 0;
  const clearSection = () => setEdits((previous) => Object.fromEntries(
    Object.entries(previous).filter(([name]) => !sectionFields.includes(name))
  ));

  return (
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (hasChanges && await saveProfile(changes)) clearSection();
    }}>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        {view === 'company' && (
          <section className={`${sectionClass} space-y-5`}>
            <h2 className="text-lg font-semibold">Brand &amp; company</h2>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)]">
              <div className="space-y-3">
                <div className="flex h-28 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 dark:border-neutral-800 dark:bg-neutral-950">
                  {logoUrl ? (
                    <img src={logoUrl} alt={`${savedProfile.brandName || projectName} logo`} className="max-h-20 max-w-[80%] object-contain" />
                  ) : (
                    <span className="material-symbols-outlined text-[32px] text-slate-400" aria-hidden="true">image</span>
                  )}
                </div>
                {fileControl('logo', 'Brand logo')}
              </div>
              <ProfileFields fields={companyFields} profile={profile} onChange={onChange} />
            </div>
          </section>
        )}

        {view === 'documents' && (
          <>
            <section className={`${sectionClass} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Repository &amp; hosting</h2>
                <div className="flex flex-wrap gap-4">
                  {savedProfile.githubUrl && <a className={linkClass} href={savedProfile.githubUrl} target="_blank" rel="noreferrer">Open repository</a>}
                  {savedProfile.hostedUrl && <a className={linkClass} href={savedProfile.hostedUrl} target="_blank" rel="noreferrer">Open hosted application</a>}
                </div>
              </div>
              <ProfileFields fields={technicalFields} profile={profile} onChange={onChange} />
              <div className="flex justify-end">{renderActions()}</div>
            </section>
            <section className={`${sectionClass} space-y-4`}>
              <h2 className="text-lg font-semibold">Project documents</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {documents.map(([kind, label]) => fileControl(kind, label))}
              </div>
            </section>
          </>
        )}

        {view === 'work' && (
          <section className={`${sectionClass} space-y-4`}>
            <h2 className="text-lg font-semibold">IT work status</h2>
            <label className="block max-w-sm text-sm">
              Status
              <select className={fieldClass} value={profile.workStatus ?? initialStatus ?? ''} onChange={(event) => onChange('workStatus', event.target.value)}>
                <option value="">Select status</option>
                {Object.entries(workStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <ProfileFields fields={workFields} profile={profile} onChange={onChange} />
          </section>
        )}
        {view !== 'documents' && <div className="flex justify-end">{renderActions()}</div>}
      </fieldset>
    </form>
  );

  function renderActions() {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {hasChanges && <Button type="button" size="sm" variant="secondary" onClick={clearSection}>Discard changes</Button>}
        <Button type="submit" size="sm" variant="accent" disabled={busy || !hasChanges}>Save changes</Button>
      </div>
    );
  }
}

function MilestoneEditor({ milestones, sectionClass, busy, saveMilestone }) {
  const [form, setForm] = useState(null);
  return (
    <section className={`${sectionClass} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Milestones</h2>
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setForm(emptyMilestone)}>Add milestone</Button>
      </div>
      {milestones.length ? (
        <ul className="divide-y divide-slate-200 dark:divide-neutral-800">
          {milestones.map((milestone) => (
            <li key={milestone._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-medium">{milestone.title}</p>
                <p>{milestoneStatuses[milestone.status]}{milestone.deadline && ` · Due ${milestone.deadline.slice(0, 10)}`}</p>
              </div>
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setForm({ ...emptyMilestone, ...milestone, deadline: milestone.deadline?.slice(0, 10) || '' })}>Edit</Button>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-neutral-700 dark:text-neutral-400">No milestones yet.</p>}
      {form && (
        <form className="grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 dark:border-neutral-800" onSubmit={async (event) => {
          event.preventDefault();
          const { _id, title, description, deadline, status } = form;
          if (await saveMilestone(_id, { title, description, deadline, status })) setForm(null);
        }}>
          <label className="text-sm">Milestone title<input className={fieldClass} required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
          <label className="text-sm">Deadline<input className={fieldClass} type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /></label>
          <label className="text-sm">Status<select className={fieldClass} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
            {Object.entries(milestoneStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label className="text-sm sm:col-span-2">Milestone details<textarea className={fieldClass} maxLength={2000} value={form.description || ''} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" variant="accent" disabled={busy}>Save milestone</Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setForm(null)}>Cancel</Button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function ItWorkspaceDetails({ token, projectId, projectName, view, initialStatus, sectionClass, onMilestonesChanged }) {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['manager-it-workspace-profile', token, projectId],
    queryFn: async () => (await managerApi.getItWorkspaceProfile(token, projectId)).data,
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [logoUrl, setLogoUrl] = useState('');
  const logoVersion = data?.files.find((file) => file.kind === 'logo')?.updatedAt;
  useEffect(() => {
    let active = true;
    let url;
    if (!logoVersion) return undefined;
    managerApi.getItWorkspaceLogo(token, projectId).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setLogoUrl(url);
    }).catch(() => {
      if (active) setLogoUrl('');
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [token, projectId, logoVersion]);

  const run = async (operation, message, refresh = true) => {
    setBusy(true);
    setFeedback(null);
    try {
      await operation();
      if (refresh) await refetch({ throwOnError: true });
      if (message) setFeedback({ message });
      return true;
    } catch (err) {
      setFeedback({ message: err.message || 'Workspace update failed.', failed: true });
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (isPending) return <p role="status">Loading IT workspace details…</p>;
  if (!data) return <div className={sectionClass}><p role="alert">{error?.message || 'Unable to load workspace details.'}</p><Button size="sm" variant="secondary" onClick={() => refetch()}>Retry</Button></div>;

  const fileControl = (kind, label) => (
    <FileControl key={kind} kind={kind} label={label} busy={busy} file={data.files.find((file) => file.kind === kind)}
      onUpload={(file) => run(() => managerApi.uploadItWorkspaceFile(token, projectId, kind, file), `${label} uploaded.`)}
      onDownload={(filename) => run(() => managerApi.downloadItWorkspaceFile(token, projectId, kind, filename), '', false)}
    />
  );

  return (
    <div className={view === 'work' ? 'grid items-start gap-4 xl:grid-cols-2' : 'space-y-4'}>
      {feedback && <p className={`${sectionClass} border-l-4 xl:col-span-2 ${feedback.failed ? 'border-l-red-500' : 'border-l-emerald-500'}`} role={feedback.failed ? 'alert' : 'status'}>{feedback.message}</p>}
      <WorkspaceProfileForm view={view} profile={data.profile} projectName={projectName} initialStatus={initialStatus} sectionClass={sectionClass}
        fileControl={fileControl} logoUrl={logoUrl} busy={busy}
        saveProfile={(edits) => run(() => managerApi.updateItWorkspaceProfile(token, projectId, edits), 'Workspace details saved.')}
      />
      <div hidden={view !== 'work'}>
        <MilestoneEditor milestones={data.milestones} sectionClass={sectionClass} busy={busy} saveMilestone={(id, milestone) =>
        run(async () => {
          await managerApi.saveItWorkspaceMilestone(token, projectId, id, milestone);
          onMilestonesChanged();
        }, 'Milestone saved.')}
        />
      </div>
    </div>
  );
}
