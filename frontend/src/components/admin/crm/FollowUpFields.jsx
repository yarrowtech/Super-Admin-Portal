import Input from '../../ui/Input';
import Select from '../../ui/Select';
import { SINGLE_DEPT_OPTIONS, PRIORITY_OPTIONS, UserPicker, TextArea } from './crmShared';

export default function FollowUpFields({ form, set, users }) {
  return (
    <>
      <Select label="Department *" required name="department" value={form.department} onChange={set('department')}
            options={[{ value: '', label: 'Select department' }, ...SINGLE_DEPT_OPTIONS]} />
      <Select label="Type" name="type" value={form.type} onChange={set('type')}
            options={['call', 'email', 'meeting', 'visit', 'proposal', 'approval', 'other'].map(t => ({ value:t, label:t.charAt(0).toUpperCase()+t.slice(1) }))} />
      <Select label="Priority" name="priority" value={form.priority} onChange={set('priority')} options={PRIORITY_OPTIONS} />
      <Input label="Due Date *" required name="dueDate" type="date" value={form.dueDate} onChange={set('dueDate')} />
      <div className="sm:col-span-2">
        <UserPicker users={users} value={form.assignedTo} onChange={set('assignedTo')} />
      </div>
      <div className="sm:col-span-2">
        <TextArea label="Notes" rows={2} name="notes" value={form.notes} onChange={set('notes')} placeholder="What needs to happen?" />
      </div>
      <div className="sm:col-span-2">
        <Input label="Next Action" name="nextAction" value={form.nextAction} onChange={set('nextAction')} />
      </div>
    </>
  );
}
