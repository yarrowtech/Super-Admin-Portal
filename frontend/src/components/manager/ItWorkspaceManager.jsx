import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { managerApi } from '../../services/manager';
import Button from '../common/Button';

const emptyForm = { id: '', description: '', memberIds: [], creating: true };

export default function ItWorkspaceManager() {
  const { token } = useAuth();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['manager-it-workspaces', token],
    queryFn: async () => (await managerApi.getItWorkspaces(token)).data,
    enabled: Boolean(token),
  });
  const [form, setForm] = useState(null);
  const [archiveId, setArchiveId] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const { availableProjects = [], workspaces = [], members = [] } = data || {};

  const mutate = async (action) => {
    setBusy(true);
    setSubmitError('');
    try {
      await action();
      setForm(null);
      setArchiveId('');
      await refetch();
    } catch (err) {
      setSubmitError(err.message || 'Unable to save the IT workspace.');
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    const action = form.creating ? managerApi.createItWorkspace : managerApi.updateItWorkspace;
    return mutate(() => action(token, form.id, { description: form.description, memberIds: form.memberIds }));
  };

  return (
    <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">IT project workspaces</h2>
        <Button variant="accent" disabled={isPending || Boolean(error) || busy} onClick={() => {
          setSubmitError('');
          setArchiveId('');
          setForm(emptyForm);
        }}>Create IT workspace</Button>
      </div>
      {isPending && <p role="status">Loading IT workspaces...</p>}
      {error && <p role="alert">{error.message} <button type="button" onClick={() => refetch()}>Retry</button></p>}
      {submitError && <p role="alert" className="text-red-600">{submitError}</p>}
      {form && (
        <form onSubmit={save} className="space-y-3">
          {form.creating && (
            <label className="block">
              Global project
              <select required value={form.id} onChange={(event) => setForm({ ...form, id: event.target.value })} className="block w-full rounded border p-2 dark:bg-neutral-800">
                <option value="">Select a global project</option>
                {availableProjects.map((project) => <option key={project._id} value={project._id}>{project.name} ({project.projectCode})</option>)}
              </select>
              {!availableProjects.length && <span>No saved global projects are available to link.</span>}
            </label>
          )}
          <label className="block">
            IT workspace description
            <textarea value={form.description} maxLength={2000} onChange={(event) => setForm({ ...form, description: event.target.value })} className="block w-full rounded border p-2 dark:bg-neutral-800" />
          </label>
          <fieldset className="grid max-h-52 gap-2 overflow-auto sm:grid-cols-2">
            <legend>IT team members</legend>
            {members.map((member) => (
              <label key={member._id} className="flex items-center gap-2">
                <input type="checkbox" checked={form.memberIds.includes(member._id)} onChange={(event) => {
                  const memberIds = event.target.checked ? [...form.memberIds, member._id] : form.memberIds.filter((id) => id !== member._id);
                  setForm({ ...form, memberIds });
                }} />
                {member.firstName} {member.lastName} ({member.role.replaceAll('_', ' ')})
              </label>
            ))}
          </fieldset>
          <div className="flex gap-2">
            <Button type="submit" variant="accent" disabled={busy || !form.id}>Save workspace</Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setForm(null)}>Cancel</Button>
          </div>
        </form>
      )}
      {!isPending && !error && !workspaces.length && <p>No IT workspaces created yet.</p>}
      {workspaces.map((project) => (
        <div key={project._id} className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          <Link className="font-semibold underline" to={`/manager/project-overview?projectId=${project._id}`}>{project.name}</Link>
          <p className="text-sm">{project.itWorkspace.description}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => {
              setArchiveId('');
              setSubmitError('');
              setForm({ id: project._id, description: project.itWorkspace.description || '', memberIds: project.itWorkspace.members || [], creating: false });
            }}>Edit workspace</Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setForm(null); setArchiveId(project._id); }}>Archive</Button>
          </div>
          {archiveId === project._id && (
            <div className="flex flex-wrap items-center gap-2">
              <span>Archive the IT workspace for {project.name}? The global project will remain available.</span>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => mutate(() => managerApi.archiveItWorkspace(token, project._id))}>Confirm archive</Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setArchiveId('')}>Cancel</Button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
