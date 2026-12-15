import { LIBRARY_CATEGORIES, LIBRARY_WORKSPACES } from '../libraryConfig';

export const buildMenuGroups = (department) => {
  const isMarketing = department === 'marketing';
  return [
    {
      label: 'Department',
      items: [
        { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
        { key: 'projects', label: 'Projects', icon: isMarketing ? 'campaign' : 'folder_copy' },
        { key: 'overview', label: 'Overview', icon: 'table_view' },
        { key: 'team-analytics', label: 'Team Analytics', icon: 'insights' },
        { key: 'deadlines', label: 'Deadlines', icon: 'event_upcoming' },
      ],
    },
    ...(isMarketing ? [{
      label: 'Marketing & Media',
      items: [
        { key: 'campaigns', label: 'Campaign Performance', icon: 'monitoring' },
        { key: 'library', label: 'Digital Library', icon: 'local_library' },
        ...LIBRARY_CATEGORIES.map(([category, label, icon]) => ({ key: 'library:' + category, label, icon })),
      ],
    }, {
      label: 'Library Workspace',
      items: LIBRARY_WORKSPACES.map(([workspace, label]) => ({
        key: 'workspace:' + workspace, label, icon: 'folder_open',
      })),
    }] : []),
    {
      label: 'Control',
      items: [
        { key: 'assets', label: 'Digital Asset Management', icon: 'perm_media' },
        { key: 'approvals', label: 'Approvals', icon: 'fact_check' },
        { key: 'activity', label: 'Activity', icon: 'history' },
      ],
    },
    {
      label: 'Workforce',
      items: [
        { key: 'tasks', label: 'Tasks', icon: 'task' },
        { key: 'attendance', label: 'Attendance', icon: 'calendar_month' },
        { key: 'jobs', label: 'Jobs', icon: 'work_outline' },
        { key: 'team', label: 'Team', icon: 'group' },
        { key: 'messages', label: 'Messages', icon: 'forum' },
      ],
    },
  ];
};
