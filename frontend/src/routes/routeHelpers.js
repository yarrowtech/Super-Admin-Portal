import { MEDIA_PORTAL_ROLES, canEnterPortal, PORTALS } from '../utils/rbac';

const preferredRoleRoute = (user) => {
  const role = user?.role;
  const outsourcingType = String(user?.metadata?.outsourcingType || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const department = String(user?.department || '')
    .trim()
    .toLowerCase()
    .replace(/[\s&-]+/g, '_');

  if (
    role === 'freelancer' ||
    department === 'outsourcing' ||
    department === 'outsource' ||
    department === 'external_workforce' ||
    outsourcingType === 'third_party_worker' ||
    outsourcingType === '3rd_party_worker' ||
    outsourcingType === 'thirdpartyworker' ||
    outsourcingType === 'freelancer' ||
    outsourcingType === 'freelaner'
  ) {
    return '/outsourcing/dashboard';
  }

  const roleRoutes = {
    super_admin: '/admin/super-admin',
    superadmin: '/admin/super-admin',
    admin: '/admin/dashboard',
    ceo: '/ceo/dashboard',
    manager: '/manager/dashboard',
    hr: '/hr/dashboard',
    employee: '/employee/dashboard',
    it: '/it/dashboard',
    it_manager: '/manager/dashboard',
    it_admin: '/it/dashboard',
    it_employee: '/employee/dashboard',
    it_hr: '/hr/dashboard',
    law: '/law/dashboard',
    law_head: '/law/dashboard',
    law_employee: '/law/dashboard',
    finance: '/finance/dashboard',
    finance_manager: '/finance/dashboard',
    finance_employee: '/finance/dashboard',
    media: '/marketing/dashboard',
    media_marketing: '/marketing/dashboard',
    marketing_head: '/marketing/head/dashboard',
    media_manager: '/marketing/dashboard',
    content_writer: '/marketing/dashboard',
    graphic_designer: '/marketing/dashboard',
    video_editor: '/marketing/dashboard',
    seo_specialist: '/marketing/dashboard',
    social_media_manager: '/marketing/dashboard',
    ads_manager: '/marketing/dashboard',
    project_manager: '/marketing/dashboard',
    department_head: '/marketing/dashboard',
    client_viewer: '/marketing/dashboard',
    sales: '/sales/dashboard',
  };

  if (role === 'media_head') {
    return '/sales/head/dashboard';
  }
  if (role === 'marketing_head') {
    return '/marketing/head/dashboard';
  }
  if (role === 'media_sales') {
    return '/sales/dashboard';
  }
  if (MEDIA_PORTAL_ROLES.includes(role)) {
    return '/marketing/dashboard';
  }

  return roleRoutes[role] || '/hr/dashboard';
};

// A revoked default portal must not redirect back to itself indefinitely.
const portalPaths = {
  [PORTALS.SUPER_ADMIN]: '/admin/super-admin',
  [PORTALS.ADMIN]: '/admin/dashboard',
  [PORTALS.CEO]: '/ceo/dashboard',
  [PORTALS.HR]: '/hr/dashboard',
  [PORTALS.MANAGER]: '/manager/dashboard',
  [PORTALS.EMPLOYEE]: '/employee/dashboard',
  [PORTALS.IT]: '/it/dashboard',
  [PORTALS.LAW]: '/law/dashboard',
  [PORTALS.MEDIA]: '/marketing/dashboard',
  [PORTALS.FINANCE]: '/finance/dashboard',
  [PORTALS.OUTSOURCING]: '/outsourcing/dashboard',
};

export const getDefaultRoute = (user) => {
  const preferred = preferredRoleRoute(user);
  const portal = preferred === '/admin/super-admin' ? PORTALS.SUPER_ADMIN : preferred.split('/')[1];
  if (canEnterPortal(user, portal)) return preferred;
  const fallback = Object.entries(portalPaths).find(([key]) => canEnterPortal(user, key));
  return fallback?.[1] || '/access-denied';
};

export const allowWithAdmin = (role) => [role, 'admin', 'super_admin', 'superadmin'];
