import { canEnterPortal } from '../utils/rbac';
import { resolvePortalMenu } from './portalMenus';

const workspaces = [
  { portal: 'super-admin', label: 'Super Admin', icon: 'admin_panel_settings', path: '/admin/super-admin' },
  { portal: 'admin', label: 'Administration', icon: 'domain', path: '/admin/dashboard' },
  { portal: 'ceo', label: 'Executive', icon: 'business_center', path: '/ceo/dashboard' },
  { portal: 'hr', label: 'Human Resources', icon: 'badge', path: '/hr/dashboard' },
  { portal: 'manager', label: 'Project Management', icon: 'assignment', path: '/manager/dashboard' },
  { portal: 'employee', label: 'My Workspace', icon: 'person', path: '/employee/dashboard' },
  { portal: 'finance', label: 'Finance', icon: 'account_balance', path: '/finance/dashboard' },
  { portal: 'it', label: 'IT Operations', icon: 'devices', path: '/it/dashboard' },
  { portal: 'law', label: 'Legal', icon: 'gavel', path: '/law/dashboard' },
  { portal: 'sales', label: 'Sales', icon: 'trending_up', path: '/sales/head/dashboard' },
  { portal: 'marketing', label: 'Marketing', icon: 'campaign', path: '/marketing/dashboard' },
  { portal: 'outsourcing', label: 'Outsourcing', icon: 'handshake', path: '/outsourcing/dashboard' },
];

export const getWorkspaceNavigation = (user) => {
  const destinations = [];
  const seen = new Set();
  const add = item => {
    if (seen.has(item.path)) return;
    seen.add(item.path);
    destinations.push(item);
  };
  for (const workspace of workspaces.filter(item => canEnterPortal(user, item.portal))) {
    // Each department's workspace entry points at its head dashboard; employees
    // are routed to their own dashboard instead.
    let path = workspace.path;
    if (workspace.portal === 'sales' && user.role === 'media_sales') path = '/sales/dashboard';
    if (workspace.portal === 'marketing' && user.role === 'marketing_head') path = '/marketing/head/dashboard';
    add({ ...workspace, path, section: workspace.label, description: 'Open workspace' });
    if (['super-admin', 'ceo', 'sales', 'marketing'].includes(workspace.portal)) continue;
    const flatten = items => items.flatMap(item => item.children?.length ? flatten(item.children) : [item]);
    for (const item of flatten(resolvePortalMenu(workspace.portal, user))) {
      if (canEnterPortal(user, item.path.split('/')[1])) add({ ...item, section: workspace.label });
    }
    if (workspace.portal === 'admin') {
      for (const item of [
        { label: 'CRM', path: '/admin/crm', icon: 'contacts' },
        { label: 'Projects & Products', path: '/admin/projects', icon: 'folder_open' },
        { label: 'API Management', path: '/admin/api-management', icon: 'hub' },
        { label: 'Digital Portfolio', path: '/admin/digital-portfolio', icon: 'workspaces' },
      ]) add({ ...item, section: workspace.label });
    }
  }
  return destinations;
};
