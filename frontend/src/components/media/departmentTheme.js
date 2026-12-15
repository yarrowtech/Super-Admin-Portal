// Single source of truth for how the Sales and Marketing departments present
// themselves: accent colors, portal naming, icons and base paths.
//
// Sales and Marketing are two separate departments that share one backing
// 'media' portal grant. Everything the user *sees* that distinguishes them --
// sidebar title, accent color, route prefix, role labels -- is defined here so
// the two portals stay visually consistent with each other while remaining
// clearly distinct, and so a label can never drift between a sidebar, a mobile
// nav and a settings page.
//
// Accents are picked for contrast against white and neutral-950 surfaces and
// meet WCAG AA for the white-on-accent active nav state.

export const DEPARTMENT_THEMES = Object.freeze({
  sales: {
    key: 'sales',
    label: 'Sales',
    portalTitle: 'Sales Portal',
    headPortalTitle: 'Sales Portal',
    icon: 'point_of_sale',
    headIcon: 'workspace_premium',
    basePath: '/sales',
    headBasePath: '/sales/head',
    employeeBasePath: '/sales/dashboard',
    headRole: 'media_head',
    employeeRole: 'media_sales',
    headLabel: 'Sales Head',
    employeeLabel: 'Sales Employee',
    accent: '#0f766e',
    accentSoft: '#ccfbf1',
    accentStrong: '#134e4a',
  },
  marketing: {
    key: 'marketing',
    label: 'Marketing',
    portalTitle: 'Marketing Portal',
    headPortalTitle: 'Marketing Portal',
    icon: 'campaign',
    headIcon: 'ads_click',
    basePath: '/marketing',
    headBasePath: '/marketing/head',
    employeeBasePath: '/marketing/dashboard',
    headRole: 'marketing_head',
    employeeRole: 'media_marketing',
    headLabel: 'Marketing Head',
    employeeLabel: 'Marketing Employee',
    accent: '#7c3aed',
    accentSoft: '#ede9fe',
    accentStrong: '#5b21b6',
  },
});

// CSS custom properties consumed by the shared portal shells and sidebars.
export const departmentThemeVars = (department) => {
  const theme = DEPARTMENT_THEMES[department] || DEPARTMENT_THEMES.sales;
  return {
    '--portal-accent': theme.accent,
    '--portal-accent-soft': theme.accentSoft,
    '--portal-accent-strong': theme.accentStrong,
  };
};

export const getDepartmentTheme = (department) =>
  DEPARTMENT_THEMES[department] || DEPARTMENT_THEMES.sales;

// Maps a backend role code to the department whose portal it belongs in.
export const departmentForRole = (role) => {
  const code = String(role || '').toLowerCase();
  if (code === 'marketing_head' || code === 'media_marketing') return 'marketing';
  if (code === 'media_head' || code === 'media_sales') return 'sales';
  return null;
};
