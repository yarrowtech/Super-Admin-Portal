const WORKSPACE_ORGANIZATION = Object.freeze({
  id: 'HOUSE_OF_MUSA',
  code: 'HOM',
  name: 'HOUSE OF MUSA',
});

const WORKSPACE_BRANDS = Object.freeze([
  { id: 'MATEBID', code: 'MATEBID', name: 'MATEBID', projectCodes: ['MATEBID'] },
  { id: 'BETTERPASS', code: 'BETTERPASS', name: 'THE BETTER PASS', projectCodes: ['BETTERPASS'] },
  { id: 'EDIFYEIGHT', code: 'EDIFYEIGHT', name: 'EDIFYEIGHT', projectCodes: ['EEC'] },
  { id: 'YARROWTECH', code: 'YARROWTECH', name: 'YARROWTECH', projectCodes: ['YARROWTECH', 'EEC_B2B', 'EFNBMMS', 'ESPORTSM', 'ERMS', 'EHC', 'SMARTFARMING'] },
  { id: 'HIREME', code: 'HIREME', name: 'HIREME', projectCodes: [] },
  { id: 'ARTBLOCK', code: 'ARTBLOCK', name: 'ARTBLOCK', projectCodes: [] },
  { id: 'GREENBAR', code: 'GREENBAR', name: 'GREENBAR', projectCodes: [] },
]);

const CANONICAL_PROJECT_NAMES = Object.freeze([
  'YARROWTECH',
  'MATEBID',
  'EdifyEight',
  'EHC',
  'Better Pass',
  'EFNBMMS',
  'ESPORTSM',
  'ERMS',
]);

const PROJECT_REGISTRY = [
  {
    code: 'YARROWTECH',
    name: 'YARROWTECH',
    description: 'Yarrowtech company project workspace.',
    launchUrl: '',
    aliases: ['YARROW TECH'],
    brandCode: 'YARROWTECH',
    projectType: 'internal_project',
  },
  {
    code: 'MATEBID',
    name: 'MATEBID',
    description: 'Digital fundraising and campaign management platform.',
    launchUrl: process.env.MATEBID_PORTAL_URL || '',
    ssoPath: '/sso-login',
    aliases: ['MATE BID', 'MADEBID', 'MADE BID'],
    brandCode: 'MATEBID',
    projectType: 'hosted_system',
  },
  {
    code: 'EEC',
    name: 'EdifyEight',
    description: 'EdifyEight teacher management workspace.',
    launchUrl: process.env.EEC_PORTAL_URL || 'https://www.edifyeight.com',
    ssoPath: '/sso/eec',
    aliases: ['EEC', 'EEC LMS', 'EEC Portal', 'ECC', 'EDIFIEIGHT', 'EDIGYEIGHT', 'EDIFYEIGHT'],
    teacherApi: true,
    brandCode: 'EDIFYEIGHT',
    projectType: 'hosted_system',
  },
  {
    code: 'EHC',
    name: 'EHC',
    description: 'Employee services and operations workspace.',
    launchUrl: process.env.EHC_PORTAL_URL || 'https://ehc.company.com',
    ssoPath: '/sso-login',
    aliases: ['EHC Portal'],
    brandCode: 'YARROWTECH',
    projectType: 'hosted_system',
  },
  {
    code: 'BETTERPASS',
    name: 'Better Pass',
    description: 'Better Pass project workspace.',
    launchUrl: process.env.BETTER_PASS_PORTAL_URL || '',
    ssoPath: '/sso-login',
    aliases: ['THE BETTER PASS', 'BETTER PASS', 'BetterPass', 'Better Pass Portal'],
    brandCode: 'BETTERPASS',
    projectType: 'hosted_system',
  },
  {
    code: 'EFNBMMS',
    name: 'EFNBMMS',
    description: 'EFNBMMS admin-management data workspace.',
    launchUrl: process.env.EFNBMMS_PORTAL_URL || '',
    ssoPath: '/sso-login',
    aliases: ['EFNBMMS Admin Management', 'EFNBMMS Portal', 'EFNBMMS API'],
    apiOnly: true,
    brandCode: 'YARROWTECH',
    projectType: 'hosted_system',
  },
  {
    code: 'ESPORTSM',
    name: 'ESPORTSM',
    description: 'ESPORTSM project workspace.',
    launchUrl: process.env.ESPORTSM_PORTAL_URL || '',
    ssoPath: '/sso-login',
    aliases: ['E Sports M', 'ESPORTS M', 'ESPORTSM Portal'],
    brandCode: 'YARROWTECH',
    projectType: 'hosted_system',
  },
  {
    code: 'ERMS',
    name: 'ERMS',
    description: 'ERMS project workspace.',
    launchUrl: process.env.ERMS_PORTAL_URL || process.env.RMS_PORTAL_URL || '',
    ssoPath: '/sso-login',
    aliases: ['RMS', 'ERMS Portal', 'RMS Portal'],
    brandCode: 'YARROWTECH',
    projectType: 'hosted_system',
  },
  {
    code: 'EEC_B2B',
    name: 'EEC-B2B',
    description: 'Yarrowtech B2B project workspace.',
    launchUrl: process.env.EEC_B2B_PORTAL_URL || '',
    ssoPath: '/sso-login',
    aliases: ['EEC B2B', 'EECB2B'],
    brandCode: 'YARROWTECH',
    projectType: 'hosted_system',
  },
  {
    code: 'SMARTFARMING',
    name: 'SMARTFARMING',
    description: 'Yarrowtech smart farming workspace.',
    launchUrl: process.env.SMARTFARMING_PORTAL_URL || '',
    ssoPath: '/sso-login',
    aliases: ['SMART FARMING'],
    brandCode: 'YARROWTECH',
    projectType: 'hosted_system',
  },
];

const findProjectByCode = (projectCode) => {
  const key = normalizeProjectKey(projectCode);
  if (!key) return null;

  return PROJECT_REGISTRY.find((project) => {
    const projectTokens = [
      project.code,
      project.name,
      ...(Array.isArray(project.aliases) ? project.aliases : []),
    ]
      .map(normalizeProjectKey)
      .filter(Boolean);

    return projectTokens.some((token) => token === key || token.includes(key) || key.includes(token));
  }) || null;
};

const normalizeProjectKey = (value) =>
  String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

const getCanonicalProject = (value) => findProjectByCode(value);

const isCanonicalProjectValue = (value) => Boolean(getCanonicalProject(value));

const normalizeProjectAssignments = (input = []) => {
  if (!Array.isArray(input)) return [];

  return input
    .map((entry) => {
      if (typeof entry === 'string') {
        const projectName = entry.trim();
        return projectName ? { projectName } : null;
      }

      if (!entry || typeof entry !== 'object') return null;

      const cleaned = {};
      if (typeof entry.projectId === 'string' && entry.projectId.trim()) cleaned.projectId = entry.projectId.trim();
      if (typeof entry.projectCode === 'string' && entry.projectCode.trim()) cleaned.projectCode = entry.projectCode.trim();
      if (typeof entry.projectName === 'string' && entry.projectName.trim()) cleaned.projectName = entry.projectName.trim();
      if (typeof entry.role === 'string' && entry.role.trim()) cleaned.role = entry.role.trim();
      if (typeof entry.status === 'string' && entry.status.trim()) cleaned.status = entry.status.trim();
      if (typeof entry.startDate === 'string' && entry.startDate.trim()) cleaned.startDate = entry.startDate.trim();
      if (typeof entry.endDate === 'string' && entry.endDate.trim()) cleaned.endDate = entry.endDate.trim();
      if (Array.isArray(entry.permissions)) {
        const permissions = entry.permissions
          .map((permission) => (typeof permission === 'string' ? permission.trim() : ''))
          .filter(Boolean);
        if (permissions.length > 0) cleaned.permissions = permissions;
      }
      if (Array.isArray(entry.moduleScopes)) {
        const moduleScopes = entry.moduleScopes
          .map((scope) => (typeof scope === 'string' ? scope.trim() : ''))
          .filter(Boolean);
        if (moduleScopes.length > 0) cleaned.moduleScopes = moduleScopes;
      }
      if (Array.isArray(entry.pages)) {
        const pages = entry.pages
          .map((page) => (typeof page === 'string' ? page.trim() : ''))
          .filter(Boolean);
        if (pages.length > 0) cleaned.pages = pages;
      }
      if (Array.isArray(entry.actions)) {
        const actions = entry.actions
          .map((action) => (typeof action === 'string' ? action.trim() : ''))
          .filter(Boolean);
        if (actions.length > 0) cleaned.actions = actions;
      }

      return Object.keys(cleaned).length > 0 ? cleaned : null;
    })
    .filter(Boolean)
    .slice(0, 100);
};

const getUserProjectAssignments = (user = {}) => {
  const metadata = user.metadata && typeof user.metadata === 'object' ? user.metadata : {};
  return normalizeProjectAssignments(metadata.projectAssignments || metadata.assignedProjects || user.projectAssignments || user.assignedProjects || []);
};

const isAssignmentActive = (assignment = {}) => {
  const status = normalizeProjectKey(assignment.status || 'active');
  if (['BLOCKED', 'REVOKED', 'SUSPENDED', 'INACTIVE', 'EXPIRED'].includes(status)) return false;

  const now = Date.now();
  if (assignment.startDate) {
    const start = new Date(assignment.startDate);
    if (!Number.isNaN(start.getTime()) && start.getTime() > now) return false;
  }
  if (assignment.endDate) {
    const end = new Date(assignment.endDate);
    if (!Number.isNaN(end.getTime()) && end.getTime() < now) return false;
  }

  return true;
};

const matchesProject = (assignment = {}, project = {}) => {
  const assignmentTokens = [
    assignment.projectId,
    assignment.projectCode,
    assignment.projectName,
    assignment.token,
  ]
    .map(normalizeProjectKey)
    .filter(Boolean);

  if (assignmentTokens.length === 0) return false;

  const projectTokens = [
    project.code,
    project.name,
    ...(Array.isArray(project.aliases) ? project.aliases : []),
  ]
    .map(normalizeProjectKey)
    .filter(Boolean);

  return assignmentTokens.some((token) =>
    projectTokens.some((projectToken) => (
      token === projectToken ||
      token.includes(projectToken) ||
      projectToken.includes(token)
    ))
  );
};

const getAccessibleProjects = (user = {}) => {
  const assignments = getUserProjectAssignments(user);
  const isAdmin = isPrivilegedProjectLauncher(user);

  return PROJECT_REGISTRY.map((project) => {
    const assignment = assignments.find((item) => matchesProject(item, project)) || null;
    const accessGranted = Boolean(isAdmin || assignment) && (isAdmin || isAssignmentActive(assignment || {}));
    const appRole = assignment?.role || user?.role || 'member';
    const integrationRole = appRole;
    const appPermissions = Array.from(
      new Set([
        ...(Array.isArray(assignment?.permissions) ? assignment.permissions : []),
        ...(Array.isArray(assignment?.moduleScopes) ? assignment.moduleScopes : []),
      ])
    );

    return {
      code: project.code,
      name: project.name,
      description: project.description,
      launchUrl: project.launchUrl,
      ssoPath: project.ssoPath,
      aliases: project.aliases,
      brandCode: project.brandCode,
      projectType: project.projectType || 'hosted_system',
      apiOnly: Boolean(project.apiOnly),
      assigned: Boolean(assignment),
      accessGranted,
      role: appRole,
      integrationRole,
      status: assignment?.status || (accessGranted ? 'active' : 'blocked'),
      startDate: assignment?.startDate || null,
      endDate: assignment?.endDate || null,
      permissions: appPermissions,
      projectAssignment: assignment
        ? {
            ...assignment,
            appRole,
            integrationRole,
            appPermissions,
          }
        : {
            appRole,
            integrationRole,
            appPermissions,
          },
    };
  });
};

const buildProjectAccessSummary = (user = {}) => {
  const projects = getAccessibleProjects(user);
  return {
    projects,
    summary: {
      total: projects.length,
      assigned: projects.filter((project) => project.assigned).length,
      accessible: projects.filter((project) => project.accessGranted).length,
      blocked: projects.filter((project) => !project.accessGranted).length,
    },
  };
};

const buildAccessTokenPayload = (user = {}, project = {}, extras = {}) => ({
  sub: String(user?._id || user?.id || ''),
  userId: String(user?._id || user?.id || ''),
  email: user?.email || '',
  name: `${String(user?.firstName || '').trim()} ${String(user?.lastName || '').trim()}`.trim(),
  role: project.role || user?.role || '',
  sourceRole: user?.role || '',
  department: user?.department || '',
  designation: String(user?.metadata?.designation || extras.designation || '').trim(),
  employeeCode: String(user?.metadata?.employeeCode || extras.employeeCode || '').trim(),
  vendorCode: String(user?.metadata?.vendorCode || extras.vendorCode || '').trim(),
  projectCode: project.code || extras.projectCode || '',
  projectName: project.name || extras.projectName || '',
  permissions: Array.isArray(project.permissions) ? project.permissions : [],
  sourcePermissions: Array.isArray(user?.permissions) ? user.permissions : [],
  accessScope: project.accessGranted ? 'project_only' : 'blocked',
  source: 'outsourcing-portal',
});

const buildProjectLaunchUrl = (project = {}, token = '', options = {}) => {
  const base = String(project.launchUrl || '').replace(/\/$/, '');
  const path = project.ssoPath || '/sso-login';
  if (!base || !token) return `${base}${path}`;
  const params = new URLSearchParams();
  params.set('token', token);
  params.set('projectCode', project.code || '');
  const redirectTo = typeof options.redirectTo === 'string' ? options.redirectTo.trim() : '';
  if (redirectTo) {
    params.set('redirectTo', redirectTo);
  }
  return `${base}${path}?${params.toString()}`;
};

const isPrivilegedProjectLauncher = (user = {}) => {
  const role = String(user?.role || '').trim().toLowerCase();
  return role === 'admin' || role === 'super_admin' || role === 'superadmin' || role === 'freelancer';
};

const buildWorkspaceCatalog = () => ({
  organization: WORKSPACE_ORGANIZATION,
  brands: WORKSPACE_BRANDS.map((brand) => ({
    ...brand,
    projects: brand.projectCodes
      .map((code) => PROJECT_REGISTRY.find((project) => project.code === code))
      .filter(Boolean)
      .map(({ launchUrl, ...project }) => ({ ...project, configured: Boolean(launchUrl) })),
  })),
});

const getProjectRoleBinding = (_projectCode, user = {}) => {
  const normalizedRole = String(user?.role || '').trim().toLowerCase();
  return {
    appRole: normalizedRole || 'member',
    appPermissions: Array.isArray(user?.permissions) ? user.permissions : [],
  };
};

module.exports = {
  CANONICAL_PROJECT_NAMES,
  WORKSPACE_ORGANIZATION,
  WORKSPACE_BRANDS,
  PROJECT_REGISTRY,
  buildWorkspaceCatalog,
  findProjectByCode,
  getCanonicalProject,
  isCanonicalProjectValue,
  normalizeProjectKey,
  normalizeProjectAssignments,
  getUserProjectAssignments,
  isAssignmentActive,
  getAccessibleProjects,
  buildProjectAccessSummary,
  buildAccessTokenPayload,
  buildProjectLaunchUrl,
  isPrivilegedProjectLauncher,
  getProjectRoleBinding,
  matchesProject,
};
