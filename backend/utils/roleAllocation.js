const ROLE_DEPARTMENT = Object.freeze({
  admin: 'Administration',
  super_admin: 'Administration',
  ceo: 'Executive',
  hr: 'Human Resources',
  it_manager: 'IT',
  it_admin: 'IT',
  it_employee: 'IT',
  it_hr: 'IT',
  finance_manager: 'Finance',
  finance_employee: 'Finance',
  law_head: 'Law',
  law_employee: 'Law',
  media_head: 'Sales',
  media_sales: 'Sales',
  media_marketing: 'Marketing',
  marketing_head: 'Marketing',
  freelancer: 'Outsourcing',
});

const getDepartmentForRole = (role, fallback = '') =>
  ROLE_DEPARTMENT[String(role || '').trim().toLowerCase()] || String(fallback || '').trim();

const normalizeDepartment = (value) => String(value || '').trim().toLowerCase();

const getRoleDisplayName = (role) => {
  const code = String(role || '').trim().toLowerCase();
  const department = ROLE_DEPARTMENT[code];
  if (!department) return code.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  const departmentPrefix = department.toLowerCase().replace(/\s+/g, '_');
  const withoutDepartment = code.startsWith(`${departmentPrefix}_`)
    ? code.slice(departmentPrefix.length + 1)
    : code;
  if (code === 'media_head') return 'Sales Head';
  if (code === 'media_sales') return 'Sales Employee';
  if (code === 'media_marketing') return 'Marketing Employee';
  if (code === 'marketing_head') return 'Marketing Head';
  if (code === 'freelancer') return 'Freelancer';
  if (code === 'admin' || code === 'super_admin') return code === 'super_admin' ? 'Super Admin' : 'Admin';
  if (code === 'ceo') return 'CEO';
  if (code === 'hr') return 'HR';
  if (withoutDepartment === 'hr') return 'HR';
  return withoutDepartment.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const isRoleValidForDepartment = (role, department) => {
  const expected = ROLE_DEPARTMENT[String(role || '').trim().toLowerCase()];
  const requested = normalizeDepartment(department);
  if (normalizeDepartment(expected) === requested && expected) return true;
  // Sales and Marketing both still live under the legacy 'media' department
  // value on existing user records, so accept it for either side.
  if (expected === 'Sales') return requested === 'media' || requested === 'media sales' || requested === 'sales';
  return expected === 'Marketing' && (requested === 'media' || requested === 'media marketing' || requested === 'marketing');
};

const buildAccessCatalog = (roleCodes) => {
  const byDepartment = new Map();
  for (const role of roleCodes) {
    const department = ROLE_DEPARTMENT[role];
    if (!department) continue;
    if (!byDepartment.has(department)) {
      byDepartment.set(department, {
        id: department.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name: department,
        roles: [],
      });
    }
    byDepartment.get(department).roles.push({
      id: role,
      code: role,
      displayName: getRoleDisplayName(role),
    });
  }
  return Array.from(byDepartment.values()).sort((a, b) => a.name.localeCompare(b.name));
};

module.exports = {
  ROLE_DEPARTMENT,
  getDepartmentForRole,
  getRoleDisplayName,
  isRoleValidForDepartment,
  buildAccessCatalog,
};
