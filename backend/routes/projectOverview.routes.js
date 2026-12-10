const { hasGlobalScope } = require('../services/managerScope.service');
const { projectOverviewScope, managerOverviewTaskScope } = require('../services/projectOverviewAccess.service');
const express = require('express');
const mongoose = require('mongoose');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { ROLES } = require('../config/roles');
const Project = require('../models/common/Project');
const Law = require('../models/department/Law');
const LawContract = require('../models/law/LawContract');
const LegalDocument = require('../models/law/LegalDocument.v2');
const ITAsset = require('../models/it/ITAsset');
const ITTicket = require('../models/it/ITTicket');
const Invoice = require('../models/finance/Invoice');
const Payment = require('../models/finance/Payment');
const Expense = require('../models/finance/Expense');
const Budget = require('../models/finance/Budget');
const Compliance = require('../models/finance/Compliance');
const User = require('../models/auth/User');
const Task = require('../models/common/Task');
const Attendance = require('../models/hr/Attendance');
const Leave = require('../models/hr/Leave');
const StaffWorkReport = require('../models/hr/StaffWorkReport');
const EmployeeTask = require('../models/employee/EmployeeTask');
const EmployeeProject = require('../models/employee/EmployeeProject');

const router = express.Router();

const READ_ONLY_PROJECT_ROLES = [
  ROLES.CEO,
  ROLES.ADMIN,
  ROLES.SUPER_ADMIN,
  ROLES.IT_MANAGER,
  ROLES.IT_ADMIN,
  ROLES.IT_EMPLOYEE,
  'employee',
  ROLES.IT_HR,
  ROLES.LAW_HEAD,
  ROLES.LAW_EMPLOYEE,
  ROLES.HR,
  ROLES.FINANCE_MANAGER,
  ROLES.FINANCE_EMPLOYEE,
  ROLES.MEDIA_HEAD,
  ROLES.MEDIA_SALES,
  ROLES.MEDIA_MARKETING,
];

const PORTAL_META = {
  law: {
    title: 'Law Project Overview',
    subtitle: 'Contracts, legal records, compliance, disputes, and legal workload by project.',
    icon: 'gavel',
    accent: '#991b1b',
  },
  it: {
    title: 'IT Project Overview',
    subtitle: 'Assets, tickets, infrastructure health, and technical workload by project.',
    icon: 'memory',
    accent: '#0369a1',
  },
  hr: {
    title: 'HR Project Overview',
    subtitle: 'People operations, attendance, leave, work reports, and HR workload by project.',
    icon: 'badge',
    accent: '#7c3aed',
  },
  finance: {
    title: 'Finance Project Overview',
    subtitle: 'Invoices, payments, expenses, budgets, compliance, and financial workload by project.',
    icon: 'account_balance',
    accent: '#047857',
  },
  manager: {
    title: 'Manager Project Overview',
    subtitle: 'Project progress, milestones, team workload, and operational execution by project.',
    icon: 'supervisor_account',
    accent: '#0f766e',
  },
  employee: {
    title: 'Employee Project Overview',
    subtitle: 'Assigned projects, tasks, personal work progress, and delivery context.',
    icon: 'person',
    accent: '#2563eb',
  },
  research: {
    title: 'Research Project Overview',
    subtitle: 'Research project context and operational visibility.',
    icon: 'science',
    accent: '#7c2d12',
  },
  ceo: {
    title: 'CEO Project Overview',
    subtitle: 'Company-wide progress, milestones, and delivery visibility by project.',
    icon: 'business_center',
    accent: '#ef4444',
  },
  sales: {
    title: 'Sales Project Overview',
    subtitle: 'Project progress and delivery context to support sales conversations.',
    icon: 'point_of_sale',
    accent: '#ea580c',
  },
};

const ROLE_PORTAL = {
  [ROLES.LAW_HEAD]: 'law',
  [ROLES.LAW_EMPLOYEE]: 'law',
  [ROLES.IT_MANAGER]: 'manager',
  [ROLES.IT_ADMIN]: 'it',
  [ROLES.IT_EMPLOYEE]: 'it',
  employee: 'employee',
  [ROLES.IT_HR]: 'hr',
  [ROLES.HR]: 'hr',
  [ROLES.FINANCE_MANAGER]: 'finance',
  [ROLES.FINANCE_EMPLOYEE]: 'finance',
  [ROLES.MEDIA_HEAD]: 'sales',
  [ROLES.MEDIA_SALES]: 'sales',
  [ROLES.MEDIA_MARKETING]: 'sales',
  [ROLES.CEO]: 'ceo',
};

const PORTAL_ROLES = {
  law: new Set([ROLES.LAW_HEAD, ROLES.LAW_EMPLOYEE, ROLES.CEO]),
  it: new Set([ROLES.IT_MANAGER, ROLES.IT_ADMIN, ROLES.IT_EMPLOYEE, ROLES.IT_HR, ROLES.CEO]),
  hr: new Set([ROLES.HR, ROLES.IT_HR, ROLES.CEO]),
  manager: new Set([ROLES.IT_MANAGER, ROLES.CEO, ROLES.ADMIN, ROLES.SUPER_ADMIN]),
  employee: new Set(['employee', ROLES.IT_EMPLOYEE, ROLES.IT_MANAGER, ROLES.CEO]),
  finance: new Set([ROLES.FINANCE_MANAGER, ROLES.FINANCE_EMPLOYEE, ROLES.CEO]),
  ceo: new Set([ROLES.CEO]),
  sales: new Set([ROLES.MEDIA_HEAD, ROLES.MEDIA_SALES, ROLES.MEDIA_MARKETING, ROLES.CEO]),
};

const objectId = (value) => (mongoose.Types.ObjectId.isValid(String(value || '')) ? new mongoose.Types.ObjectId(String(value)) : null);
const toNumber = (value) => Number(value) || 0;
const sum = (rows, field) => rows.reduce((total, row) => total + toNumber(row?.[field]), 0);
const fmtMoney = (value) => `INR ${Math.round(toNumber(value)).toLocaleString('en-IN')}`;
const pct = (done, total) => (total ? Math.round((done / total) * 100) : 0);

const resolvePortal = (req) => {
  const requested = String(req.query.portal || '').toLowerCase();
  const role = String(req.user?.role || '').toLowerCase();
  const fallback = ROLE_PORTAL[role] || 'manager';
  if (!requested || !PORTAL_META[requested]) return fallback;
  if ([ROLES.ADMIN, ROLES.SUPER_ADMIN, 'superadmin'].includes(role)) return requested;
  if (!PORTAL_ROLES[requested]?.has(role)) return fallback;
  return requested;
};

const projectFilter = (query = {}) => {
  const filter = { archivedAt: null };
  if (query.status) filter.status = query.status;
  if (query.search) {
    const q = new RegExp(String(query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$and = [{ $or: [{ name: q }, { description: q }, { projectCode: q }] }];
  }
  return filter;
};

const managesItWorkspace = (project, user, portal) => portal === 'manager' && user.role !== ROLES.CEO && !project.itWorkspace?.archivedAt && Boolean(project.itWorkspace?.owner) && (
  String(project.itWorkspace.owner) === String(user._id) || hasGlobalScope(user)
);

const listProjects = async (query = {}, user = {}, portal = null) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 200, 1), 200);
  const skip = (page - 1) * limit;
  const filter = { $and: [projectFilter(query), await projectOverviewScope(user, portal)] };
  const [items, total] = await Promise.all([
    Project.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .select(`name description projectCode logo status priority progress startDate endDate deadline budget projectManager teamMembers milestones technologies notes updatedAt${portal === 'manager' ? ' itWorkspace.owner itWorkspace.archivedAt' : ''}`)
      .lean(),
    Project.countDocuments(filter),
  ]);
  const pageItems = portal === 'manager' ? items.map(({ itWorkspace, ...item }) => ({
    ...item, managesItWorkspace: managesItWorkspace({ itWorkspace }, user, portal),
  })) : items;

  // Server-side task progress rollup (Phase 2B) — one aggregation for the
  // whole page instead of an N+1 query per project. Non-breaking: the
  // existing `progress` field (manually set, used by older UI) is left
  // untouched; this adds a separate `taskProgress` block that's only
  // populated for real (non-virtual) projects with at least one task.
  const realIds = pageItems.map((item) => item?._id).filter(Boolean);
  let countsByProject = new Map();
  if (realIds.length) {
    const taskScope = portal === 'manager' ? await managerOverviewTaskScope(user) : {};
    const rows = await Task.aggregate([
      { $match: { project: { $in: realIds }, ...taskScope } },
      { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } },
    ]);
    countsByProject = rows.reduce((map, row) => {
      const key = String(row._id.project);
      const entry = map.get(key) || { pending: 0, 'in-progress': 0, review: 0, completed: 0, cancelled: 0 };
      entry[row._id.status] = row.count;
      map.set(key, entry);
      return map;
    }, new Map());
  }

  const withTaskProgress = pageItems.map((item) => {
    const counts = item?._id ? countsByProject.get(String(item._id)) : null;
    if (!counts) return item;
    const pending = counts.pending || 0;
    const inProgress = counts['in-progress'] || 0;
    const review = counts.review || 0;
    const completed = counts.completed || 0;
    const cancelled = counts.cancelled || 0;
    const nonCancelledTotal = pending + inProgress + review + completed;
    return {
      ...item,
      taskProgress: {
        totalTasks: pending + inProgress + review + completed + cancelled,
        pendingTasks: pending,
        inProgressTasks: inProgress,
        reviewTasks: review,
        completedTasks: completed,
        cancelledTasks: cancelled,
        progressPercent: nonCancelledTotal ? Math.round((completed / nonCancelledTotal) * 100) : null,
      },
    };
  });

  return {
    items: withTaskProgress,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const baseProjectSummary = (project) => ({
  id: project?._id,
  name: project?.name || project?.projectCode || 'Project',
  description: project?.description || 'Project workspace.',
  code: project?.projectCode || '',
  status: project?.status || 'planning',
  priority: project?.priority || 'medium',
  progress: toNumber(project?.progress),
  logo: project?.logo || null,
  startDate: project?.startDate || null,
  endDate: project?.endDate || project?.deadline || null,
  technologies: Array.isArray(project?.technologies) ? project.technologies : [],
  notes: project?.notes || '',
  budget: project?.budget || {},
  client: project?.client || null,
});

const getLawOverview = async (projectId) => {
  const scope = { projectId };
  // Legal Documents (Documents > Legal Documents) live in a separate
  // collection from the generic Law records above — without querying it too,
  // documents created there never show up on the project overview even
  // though they're real legal work done against this project.
  const legalDocScope = { projectId, deletedAt: null };
  const agreedScope = { ...legalDocScope, 'customerAgreement.agreed': true };
  // Compliance = the two sections under the Law Portal's Compliance nav
  // group (Privacy & Policy, IP & Copyright). Broken out on its own instead
  // of being folded silently into the generic "Legal Records" total, since
  // that's specifically what gets created via New Policy / New IP record.
  const complianceScope = { ...scope, section: { $in: ['privacy-policy', 'ip-copyright'] } };
  const [
    records, contracts, pendingContracts, expiringSoon, disputes, legalDocs, customerAgreed, compliance,
    recentRecords, recentContracts, recentLegalDocs, recentAgreements, recentCompliance,
  ] = await Promise.all([
    Law.countDocuments(scope),
    LawContract.countDocuments(scope),
    LawContract.countDocuments({ ...scope, approvalStatus: { $in: ['pending', 'draft'] } }),
    LawContract.countDocuments({ ...scope, expiryDate: { $gte: new Date(), $lte: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30) } }),
    Law.countDocuments({ ...scope, section: { $in: ['cases', 'disputes-fraud'] } }),
    LegalDocument.countDocuments(legalDocScope),
    LegalDocument.countDocuments(agreedScope),
    Law.countDocuments(complianceScope),
    Law.find(scope).sort({ updatedAt: -1 }).limit(6).select('title section status priority updatedAt').lean(),
    LawContract.find(scope).sort({ updatedAt: -1 }).limit(6).select('title contractType status approvalStatus expiryDate updatedAt').lean(),
    LegalDocument.find(legalDocScope).sort({ updatedAt: -1 }).limit(6).select('title documentNumber type status priority updatedAt').lean(),
    LegalDocument.find(agreedScope).sort({ 'customerAgreement.agreedAt': -1 }).limit(6).select('title type priority customerAgreement').lean(),
    Law.find(complianceScope).sort({ updatedAt: -1 }).limit(6).select('title section status priority updatedAt').lean(),
  ]);
  // The client's own row rendering picks up whatever `updatedAt` a row
  // carries — reuse that for the agreement date instead of the doc's own
  // updatedAt, since what matters here is *when the client agreed*.
  const recentAgreementRows = recentAgreements.map((doc) => ({
    _id: doc._id,
    title: doc.title,
    type: doc.type,
    priority: doc.priority,
    status: 'Customer Agreed',
    updatedAt: doc.customerAgreement?.agreedAt || null,
  }));
  return {
    metrics: [
      { label: 'Legal Records', value: records, icon: 'description' },
      { label: 'Legal Documents', value: legalDocs, icon: 'article' },
      { label: 'Compliance', value: compliance, icon: 'policy' },
      { label: 'Contracts', value: contracts, icon: 'contract' },
      { label: 'Pending Approval', value: pendingContracts, icon: 'pending_actions' },
      { label: 'Expiring Soon', value: expiringSoon, icon: 'event_busy' },
      { label: 'Disputes', value: disputes, icon: 'balance' },
      { label: 'Customer Agreed', value: legalDocs ? `${customerAgreed}/${legalDocs}` : 0, icon: 'verified_user' },
    ],
    sections: [
      { title: 'Recent Legal Documents', type: 'records', rows: recentLegalDocs },
      { title: 'Recent Compliance Records', type: 'records', rows: recentCompliance },
      { title: 'Customer Agreements', type: 'records', rows: recentAgreementRows },
      { title: 'Recent Legal Records', type: 'records', rows: recentRecords },
      { title: 'Recent Contracts', type: 'contracts', rows: recentContracts },
    ],
  };
};

const getItOverview = async (projectId) => {
  const scope = { projectId };
  const [assets, activeAssets, openTickets, criticalTickets, recentAssets, recentTickets] = await Promise.all([
    ITAsset.countDocuments(scope),
    ITAsset.countDocuments({ ...scope, status: 'active' }),
    ITTicket.countDocuments({ ...scope, status: { $in: ['open', 'in-progress'] } }),
    ITTicket.countDocuments({ ...scope, priority: 'critical', status: { $nin: ['resolved', 'closed'] } }),
    ITAsset.find(scope).sort({ updatedAt: -1 }).limit(6).select('name assetTag type status department updatedAt').lean(),
    ITTicket.find(scope).sort({ updatedAt: -1 }).limit(6).select('title priority status category updatedAt').lean(),
  ]);
  return {
    metrics: [
      { label: 'Assets', value: assets, icon: 'devices' },
      { label: 'Active Assets', value: activeAssets, icon: 'verified' },
      { label: 'Open Tickets', value: openTickets, icon: 'confirmation_number' },
      { label: 'Critical Tickets', value: criticalTickets, icon: 'priority_high' },
      { label: 'Health Score', value: `${Math.max(40, 100 - openTickets * 4 - criticalTickets * 8)}%`, icon: 'monitor_heart' },
    ],
    sections: [
      { title: 'Recent Assets', type: 'assets', rows: recentAssets },
      { title: 'Recent Tickets', type: 'tickets', rows: recentTickets },
    ],
  };
};

const getFinanceOverview = async (projectId) => {
  const scope = { projectId };
  const [invoices, payments, expenses, budgets, compliance, recentInvoices, recentExpenses, budgetRows] = await Promise.all([
    Invoice.find(scope).select('total status createdAt').lean(),
    Payment.find(scope).select('amount status createdAt').lean(),
    Expense.find(scope).select('amount status category createdAt').lean(),
    Budget.find(scope).select('allocated spent department fiscalYear status').lean(),
    Compliance.countDocuments(scope),
    Invoice.find(scope).sort({ updatedAt: -1 }).limit(6).select('invoiceNumber clientName total status dueDate updatedAt').lean(),
    Expense.find(scope).sort({ updatedAt: -1 }).limit(6).select('title category amount status updatedAt').lean(),
    Budget.find(scope).sort({ updatedAt: -1 }).limit(6).select('department allocated spent fiscalYear status updatedAt').lean(),
  ]);
  const allocated = sum(budgets, 'allocated');
  const spent = sum(budgets, 'spent') + sum(expenses, 'amount');
  return {
    metrics: [
      { label: 'Invoices', value: invoices.length, icon: 'receipt_long' },
      { label: 'Payments', value: payments.length, icon: 'payments' },
      { label: 'Expenses', value: fmtMoney(sum(expenses, 'amount')), icon: 'request_quote' },
      { label: 'Budget Used', value: `${pct(spent, allocated)}%`, icon: 'account_balance_wallet' },
      { label: 'Compliance Items', value: compliance, icon: 'verified' },
    ],
    sections: [
      { title: 'Recent Invoices', type: 'invoices', rows: recentInvoices },
      { title: 'Recent Expenses', type: 'expenses', rows: recentExpenses },
      { title: 'Budget Lines', type: 'budgets', rows: budgetRows },
    ],
  };
};

const getHrOverview = async (projectId) => {
  const scope = { projectId };
  const [attendance, leaves, reports, tasks, recentReports, recentTasks] = await Promise.all([
    Attendance.countDocuments(scope),
    Leave.countDocuments(scope),
    StaffWorkReport.countDocuments(scope),
    Task.countDocuments({ $or: [{ project: projectId }, { projectId }] }),
    StaffWorkReport.find(scope).sort({ updatedAt: -1 }).limit(6).select('title status employee date updatedAt').lean(),
    Task.find({ $or: [{ project: projectId }, { projectId }] }).sort({ updatedAt: -1 }).limit(6).select('title status priority dueDate updatedAt').lean(),
  ]);
  return {
    metrics: [
      { label: 'Attendance Rows', value: attendance, icon: 'calendar_month' },
      { label: 'Leave Requests', value: leaves, icon: 'event_note' },
      { label: 'Work Reports', value: reports, icon: 'assignment' },
      { label: 'HR Tasks', value: tasks, icon: 'task_alt' },
    ],
    sections: [
      { title: 'Recent Work Reports', type: 'workReports', rows: recentReports },
      { title: 'Recent HR Tasks', type: 'tasks', rows: recentTasks },
    ],
  };
};

const getManagerOverview = async (project, projectId, taskScope, workspaceMembers) => {
  const teamSize = workspaceMembers?.length ?? project.teamMembers?.length ?? 0;
  const milestones = Array.isArray(project.milestones) ? project.milestones : [];
  const completed = milestones.filter((item) => item.status === 'completed').length;
  const projectTasks = taskScope ? { project: projectId, ...taskScope } : { $or: [{ project: projectId }, { projectId }] };
  const [tasks, openTasks, completedTasks] = await Promise.all([
    Task.find(projectTasks).sort({ updatedAt: -1 }).limit(8).select('title status priority dueDate updatedAt').lean(),
    Task.countDocuments({ ...projectTasks, status: { $in: ['pending', 'in-progress', 'review'] } }),
    taskScope ? Task.countDocuments({ ...projectTasks, status: 'completed' }) : 0,
  ]);
  const taskCount = openTasks + completedTasks;
  const progress = taskScope && taskCount ? pct(completedTasks, taskCount) : toNumber(project.progress);
  return {
    metrics: [
      { label: 'Progress', value: `${progress}%`, icon: 'trending_up' },
      { label: 'Team Members', value: teamSize, icon: 'group' },
      { label: 'Milestones', value: milestones.length, icon: 'flag' },
      { label: 'Completed Milestones', value: completed, icon: 'task_alt' },
      { label: 'Open Tasks', value: openTasks, icon: 'pending_actions' },
    ],
    sections: [
      { title: 'Milestones', type: 'milestones', rows: milestones.slice(0, 8) },
      { title: 'Recent Tasks', type: 'tasks', rows: tasks },
    ],
  };
};

const getEmployeeOverview = async (req, projectId) => {
  const userId = objectId(req.user?.id || req.user?._id);
  const [employeeProjects, employeeTasks] = await Promise.all([
    EmployeeProject.find({ $or: [{ projectId }, { project: projectId }], ...(userId ? { employee: userId } : {}) }).sort({ updatedAt: -1 }).limit(6).lean(),
    EmployeeTask.find({ $or: [{ projectId }, { project: projectId }], ...(userId ? { employee: userId } : {}) }).sort({ updatedAt: -1 }).limit(8).lean(),
  ]);
  return {
    metrics: [
      { label: 'Assigned Project Rows', value: employeeProjects.length, icon: 'folder_open' },
      { label: 'Assigned Tasks', value: employeeTasks.length, icon: 'task_alt' },
      { label: 'Completed Tasks', value: employeeTasks.filter((task) => ['done', 'completed', 'closed'].includes(String(task.status).toLowerCase())).length, icon: 'check_circle' },
      { label: 'Pending Tasks', value: employeeTasks.filter((task) => !['done', 'completed', 'closed'].includes(String(task.status).toLowerCase())).length, icon: 'pending' },
    ],
    sections: [
      { title: 'My Project Rows', type: 'employeeProjects', rows: employeeProjects },
      { title: 'My Tasks', type: 'employeeTasks', rows: employeeTasks },
    ],
  };
};

const getEmptyPortalOverview = (portal, project = {}) => {
  const progress = toNumber(project.progress);
  const metricMap = {
    law: [
      { label: 'Legal Records', value: 0, icon: 'description' },
      { label: 'Contracts', value: 0, icon: 'contract' },
      { label: 'Pending Approval', value: 0, icon: 'pending_actions' },
      { label: 'Expiring Soon', value: 0, icon: 'event_busy' },
      { label: 'Disputes', value: 0, icon: 'balance' },
    ],
    it: [
      { label: 'Assets', value: 0, icon: 'devices' },
      { label: 'Active Assets', value: 0, icon: 'verified' },
      { label: 'Open Tickets', value: 0, icon: 'confirmation_number' },
      { label: 'Critical Tickets', value: 0, icon: 'priority_high' },
      { label: 'Health Score', value: '100%', icon: 'monitor_heart' },
    ],
    finance: [
      { label: 'Invoices', value: 0, icon: 'receipt_long' },
      { label: 'Payments', value: 0, icon: 'payments' },
      { label: 'Expenses', value: fmtMoney(0), icon: 'request_quote' },
      { label: 'Budget Used', value: '0%', icon: 'account_balance_wallet' },
      { label: 'Compliance Items', value: 0, icon: 'verified' },
    ],
    hr: [
      { label: 'Attendance Rows', value: 0, icon: 'calendar_month' },
      { label: 'Leave Requests', value: 0, icon: 'event_note' },
      { label: 'Work Reports', value: 0, icon: 'assignment' },
      { label: 'HR Tasks', value: 0, icon: 'task_alt' },
    ],
    employee: [
      { label: 'Assigned Project Rows', value: 0, icon: 'folder_open' },
      { label: 'Assigned Tasks', value: 0, icon: 'task_alt' },
      { label: 'Completed Tasks', value: 0, icon: 'check_circle' },
      { label: 'Pending Tasks', value: 0, icon: 'pending' },
    ],
    manager: [
      { label: 'Progress', value: `${progress}%`, icon: 'trending_up' },
      { label: 'Team Members', value: 0, icon: 'group' },
      { label: 'Milestones', value: 0, icon: 'flag' },
      { label: 'Completed Milestones', value: 0, icon: 'task_alt' },
      { label: 'Open Tasks', value: 0, icon: 'pending_actions' },
    ],
    sales: [
      { label: 'Progress', value: `${progress}%`, icon: 'trending_up' },
      { label: 'Milestones', value: 0, icon: 'flag' },
      { label: 'Open Tasks', value: 0, icon: 'pending_actions' },
    ],
  };
  return {
    metrics: metricMap[portal] || metricMap.manager,
    sections: [
      { title: 'Recent Work', type: 'recentWork', rows: [] },
      { title: 'Pending Items', type: 'pendingItems', rows: [] },
    ],
  };
};

const getPortalOverview = async (portal, project, req) => {
  const projectId = project._id;
  if (portal === 'law') return getLawOverview(projectId);
  if (portal === 'it') return getItOverview(projectId);
  if (portal === 'finance') return getFinanceOverview(projectId);
  if (portal === 'hr') return getHrOverview(projectId);
  if (portal === 'employee') return getEmployeeOverview(req, projectId);
  const taskScope = portal === 'manager' ? await managerOverviewTaskScope(req.user) : null;
  return getManagerOverview(project, projectId, taskScope, portal === 'manager' && !project.itWorkspace?.archivedAt ? project.itWorkspace?.members : undefined);
};

router.use(authenticate);
router.use(authorize(...READ_ONLY_PROJECT_ROLES));

router.get('/projects', async (req, res) => {
  try {
    const portal = resolvePortal(req);
    const data = await listProjects(req.query || {}, req.user, portal);
    res.json({ success: true, data: { ...data, portal, meta: PORTAL_META[portal] } });
  } catch (err) {
    req.log?.error?.({ err }, 'Project overview list error');
    res.status(500).json({ success: false, error: 'Failed to fetch project overview list' });
  }
});

router.get('/projects/:projectId/overview', async (req, res) => {
  try {
    const portal = resolvePortal(req);
    const rawId = String(req.params.projectId || '').trim();
    const id = objectId(rawId);
    const q = new RegExp(`^${rawId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    const identity = id ? { _id: id } : { $or: [{ projectCode: q }, { name: q }] };
    const project = await Project.findOne({
      $and: [identity, projectFilter(), await projectOverviewScope(req.user, portal)],
    }).lean();
    const resolvedProject = project;
    if (!resolvedProject) return res.status(404).json({ success: false, error: 'Project not found' });
    const overview = await getPortalOverview(portal, project, req);
    // Law employees only get the aggregate counts; record/contract/document titles stay closed to them
    // (they reach specific items solely through tasks the law head assigns - middlewares/lawTaskLinks.js).
    if (portal === 'law' && String(req.user?.role || '').toLowerCase() === ROLES.LAW_EMPLOYEE) {
      overview.sections = [];
    }
    res.json({
      success: true,
      data: {
        portal,
        meta: PORTAL_META[portal],
        project: baseProjectSummary(resolvedProject),
        managesItWorkspace: managesItWorkspace(project, req.user, portal),
        ...overview,
      },
    });
  } catch (err) {
    req.log?.error?.({ err, projectId: req.params.projectId }, 'Project overview detail error');
    res.status(500).json({ success: false, error: 'Failed to fetch project overview detail' });
  }
});

router.listProjects = listProjects;
module.exports = router;
