import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { managerApi } from '../../services/manager';
import Button from '../common/Button';

const emptyForm = { id: '', description: '', memberIds: [], creating: true };

export default function ItWorkspaceManager({ projectId, onWorkspaceChanged }) {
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
  const workspace = projectId ? workspaces.find((project) => String(project._id) === projectId) : null;
  const allMembersSelected = Boolean(form) && members.length > 0 && members.every((member) => form.memberIds.includes(member._id));

  const mutate = async (action) => {
    setBusy(true);
    setSubmitError('');
    try {
      await action();
      setForm(null);
      setArchiveId('');
      await refetch();
      onWorkspaceChanged?.();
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
        <h2 className="text-base font-semibold">{projectId ? 'IT team' : 'IT workspace setup'}</h2>
        {!projectId && (
          <Button variant="accent" size="sm" disabled={isPending || Boolean(error) || busy || Boolean(form)} onClick={() => {
            setSubmitError('');
            setForm(emptyForm);
          }}>Set up IT workspace</Button>
        )}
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
          <fieldset>
            <legend>IT team members</legend>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="mb-2"
              disabled={busy || members.length === 0}
              onClick={() => setForm({ ...form, memberIds: allMembersSelected ? [] : members.map((member) => member._id) })}
            >
              {allMembersSelected ? 'Deselect all' : 'Select all'}
            </Button>
            <div className="grid max-h-52 gap-2 overflow-auto sm:grid-cols-2">
              {members.map((member) => (
                <label key={member._id} className="flex items-center gap-2">
                  <input type="checkbox" checked={form.memberIds.includes(member._id)} onChange={(event) => {
                    const memberIds = event.target.checked ? [...form.memberIds, member._id] : form.memberIds.filter((id) => id !== member._id);
                    setForm({ ...form, memberIds });
                  }} />
                  {member.firstName} {member.lastName} ({member.role.replaceAll('_', ' ')})
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <Button type="submit" variant="accent" disabled={busy || !form.id}>Save workspace</Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setForm(null)}>Cancel</Button>
          </div>
        </form>
      )}
      {workspace && !form && (
        <div className="space-y-3">
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {members.filter((member) => workspace.itWorkspace.members?.includes(member._id)).map((member) => (
              <li key={member._id} className="rounded-lg border border-neutral-200 px-3 py-2 dark:border-neutral-800">
                {member.firstName} {member.lastName}
              </li>
            ))}
          </ul>
          {!workspace.itWorkspace.members?.length && <p className="text-sm text-neutral-500">No members assigned.</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => {
              setArchiveId('');
              setSubmitError('');
              setForm({ id: workspace._id, description: workspace.itWorkspace.description || '', memberIds: workspace.itWorkspace.members || [], creating: false });
            }}>Edit team</Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setForm(null); setArchiveId(workspace._id); }}>Archive IT workspace</Button>
          </div>
          {archiveId === workspace._id && (
            <div className="flex flex-wrap items-center gap-2">
              <span>Archive the IT workspace for {workspace.name}? This ends access granted through the IT workspace.</span>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => mutate(() => managerApi.archiveItWorkspace(token, workspace._id))}>Confirm archive</Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setArchiveId('')}>Cancel</Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
