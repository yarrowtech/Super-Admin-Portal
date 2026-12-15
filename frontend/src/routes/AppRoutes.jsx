import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Loader from '../components/common/Loader';
import AccessDenied from '../components/common/AccessDenied';
const PublicSalesForm = lazy(() => import('../components/media/PublicSalesForm'));
const AdminLegalApprovals = lazy(() => import('../components/ceo/CEOLegalApproval'));
const AdminMarketingAnalytics = lazy(() => import('../components/ceo/marketing/CEOMarketingAnalytics'));
const ApiManagementPage = lazy(() => import('../components/admin/ApiManagement'));
import {
  LoginPage,
  NotFoundPage,
  AdminDashboardPage,
  SuperAdminDashboardPage,
  AdminProjectsPage,
  HostedProjectWorkspacePage,
  AdminDepartmentsPage,
  AdminSecurityPage,
  AdminSystemLogsPage,
  AdminReportsPage,
  AdminWorkflowsPage,
  AdminUsersPage,
  AdminOutsourcingDashboardPage,
  AdminOutsourcingFreelancersPage,
  AdminOutsourcingJobsPage,
  AdminOutsourcingContractsPage,
  AdminOutsourcingReportsPage,
  AdminOutsourcingSupportPage,
  HRDashboardPage,
  HRTasksPage,
  HROutsourcingPage,
  AttendancePage,
  LeavePage,
  RecruitmentPage,
  PerformancePage,
  CommunicationPage,
  HRProfilesPage,
  OutsourcingDashboardPage,
  OutsourcingJobsPage,
  OutsourcingContractsPage,
  OutsourcingTimeLogsPage,
  OutsourcingProfilePage,
  OutsourcingActivityPage,
  OutsourcingPaymentsPage,
  OutsourcingSettingsPage,
  OutsourcingSupportPage,
  MediaDashboardPage,
  MediaProjectDetailPage,
  MediaHeadDashboardPage,
  MediaHeadProjectDetailPage,
  MarketingHeadDashboardPage,
  MarketingHeadProjectDetailPage,
  ProjectOverviewPage,
  SalesDashboardPage,
  SalesQueryPage,
  SalesSubmissionPage,
  SalesProjectOverviewPage,
  SalesProfilePage,
  // Legal Document Management
  LegalDocManagementPage,
  LSWLegalLibraryPage,
  AdminLegalRegistryPage,
  AdminLegalLibraryPage,
  AdminSalesSubmissionsPage,
  LawContractsPage,
  LawDashboardPage,
  LawTeamPage,
  LawMessagesPage,
  DepartmentTeamPage,
  DepartmentMessagesPage,
  LawSettingsPage,
  LawSupportPage,
  EfnbmmsPolicyPage,
  TaskWorkspacePage,
  DepartmentAttendancePage,
  DepartmentJobsPage,
  SalesTasksPage,
  SalesAttendancePage,
  SalesTeamPage,
  SalesMessagesPage,
  ITDashboard,
  ITOverviewPage,
  ITProductsPage,
  ITProductWorkspacePage,
  ITTicketsPage,
  ITTicketDetailPage,
  ITAssetsPage,
  ITAssetDetailPage,
  ITOperationsPage,
  ITActivityPage,
  ITSecurityPage,
  ITUserAccessPage,
  ITChangesPage,
  ITReportsPage,
  ITSettingsPage,
  ITSupportCenterPage,
  CEOMarketingMapPage,
  FinanceOverviewPage,
  FinanceDepartmentProfilesPage,
  FinanceInvoicesPage,
  FinanceInvoiceDetailPage,
  FinancePaymentsPage,
  FinanceExpensesPage,
  FinanceBudgetsPage,
  FinanceAccountingPage,
  FinanceReportsPage,
  FinanceCompliancePage,
  FinanceDirectoryPage,
  FinanceActivityPage,
  FinanceApprovalsPage,
  FinanceControlTowerPage,
  FinanceDisputesPage,
  FinanceDisputeDetailPage,
  FinanceRefundsPage,
  FinanceNonCompliancePage,
  FinanceReviewPage,
  FinanceSettingsPage,
  FinanceSupportPage,
  HRSettingsPage,
  EmployeeSettingsPage,
  ManagerSettingsPage,
  SalesSettingsPage,
  HRSupportPage,
  EmployeeSupportPage,
  ManagerSupportPage,
  SalesSupportPage,
  ITSupportPage,
  AdminSupportPage,
  AdminSupportCenterPage,
  AdminSettingsPage,
  AdminCRMPage,
  AdminPortfolioPage,
  PortfolioViewerPage,
  PortfolioCategoryWorkspacePage,
  PortfolioAssetDetailPage,
  OutsourcingProjectsPage,
  OutsourcingEfnbmmsAdminManagementPage,
  OutsourcingEdifyEightWorkspacePage,
  OutsourcingEdifyEightTeachersPage,
  EmployeeDashboardPage,
  EmployeeTasksPage,
  EmployeeProjectsPage,
  EmployeeJobsPage,
  EmployeeAttendancePage,
  EmployeeLeavePage,
  EmployeeTeamPage,
  EmployeeDocumentsPage,
  EmployeeProfileRoute,
  EmployeeChatPage,
  ManagerDashboardPage,
  ManagerTeamPage,
  ManagerTasksPage,
  ManagerWorkReviewsPage,
  ManagerLeavePage,
} from '../pages';
import {
  AdminLayout,
  CEOPortalLayout,
  FinanceLayout,
  HRLayout,
  ITLayout,
  LawLayout,
  OutsourcingLayout,
  EmployeeLayout,
  ManagerLayout,
  prefetchPortalShell,
} from '../layouts/portals';
import { useAuth } from '../context/AuthContext';
import { canAccessPortal, PORTALS } from '../utils/rbac';
import { dashboardWorkflowApi } from '../services/dashboardWorkflow';
import { itApi } from '../services/it';
import { lawApi } from '../services/law';
import { LawHome, LawHeadOnly } from '../components/law/LawRoleGates';
const LawAssignedWorkPage = lazy(() => import('../components/law/LawAssignedWorkPage'));
const LawDocumentWorkPage = lazy(() => import('../components/law/LawDocumentWorkPage'));
import { hrApi } from '../services/hr';
import { managerModulesApi, outsourcingModulesApi } from '../services/departmentModules';
import { allowRoleWithAdmin as allow, defaultRolePath, OutsourcingRoute, PrivateRoute } from './routeGuards';
import activityTracker from '../services/activityTracker';
import YarrowtechWorkspacePage from '../components/yarrowtech/YarrowtechWorkspacePage';

// hrApi's createJobPost takes (data, token) — the reverse of the (token, data)
// order every other department's job-post API and DepartmentJobsPage use —
// so it's wrapped here rather than changing hrApi's long-established signature.
const hrJobsApi = {
  getJobPosts: hrApi.getJobPosts,
  createJobPost: (token, data) => hrApi.createJobPost(data, token),
  updateJobPost: (token, id, data) => hrApi.updateJobPost(id, data, token),
  deleteJobPost: (token, id) => hrApi.deleteJobPost(id, token),
};

const adminRoles = ['admin', 'super_admin', 'superadmin'];
// Must stay in step with the MODULES registry in AdminCRMPage: an id missing
// here has a sidebar entry but no route, so opening it lands on nothing.
const MODULES_CRM = ['dashboard','clients','influencers','pipeline','projects','import','contacts','statuses','email','followups','reminders','comms','activity','vendors','analytics','settings'];
// No backend role is literally 'manager' (User.role enum has no such value —
// see backend/config/roles.js) — the Manager portal is IT-manager-only today.
const managerRoles = ['it_manager', ...adminRoles];
const employeeRoles = ['employee', 'it_employee', 'finance_employee', ...adminRoles];
let lastPortalEntryKey = '';

const titleCase = (value = '') =>
  String(value || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();

const routeActivityMeta = (pathname) => {
  const parts = String(pathname || '').split('/').filter(Boolean);
  if (parts.length === 0 || parts[0] === 'login' || (parts[0] === 'outsourcing' && parts[1] === 'login')) return null;

  let portal = parts[0];
  let modulePart = parts[1] || 'dashboard';
  if (portal === 'it' && parts[1] === 'dashboard') modulePart = parts[2] || 'overview';
  if (portal === 'sales' && parts[1] === 'head') modulePart = parts[2] || 'dashboard';
  if (portal === 'marketing' && parts[1] === 'head') modulePart = parts[2] || 'dashboard';
  if (portal === 'marketing' && parts[1] === 'dashboard') modulePart = parts[2] || 'dashboard';
  if (portal === 'admin' && parts[1] === 'super-admin') portal = 'super-admin';

  const module = titleCase(modulePart || portal || 'Dashboard');
  const page = modulePart === 'dashboard' || modulePart === 'overview'
    ? `${titleCase(portal)} Dashboard`
    : module;

  return {
    portal: portal.replace(/-/g, '_').toUpperCase(),
    module,
    page,
    route: pathname,
  };
};

function LegacyMediaRoute() {
  const { pathname, search, hash } = useLocation();
  const nextPath = pathname
    .replace(/^\/media\/sales(?=\/|$)/i, '/sales')
    .replace(/^\/media\/head(?=\/|$)/i, '/sales/head')
    .replace(/^\/media\/dashboard(?=\/|$)/i, '/marketing/dashboard')
    .replace(/^\/media\/?$/i, '/marketing/dashboard');
  return <Navigate replace to={{ pathname: nextPath === pathname ? '/marketing/dashboard' : nextPath, search, hash }} />;
}

function LegacyManagerProjectRoute() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={{ pathname: pathname.replace(/^\/manager\/project-overview/i, '/manager/projects'), search, hash }} />;
}

const PortalRoute = ({ portal, children }) => {
  const { user, token, loading } = useAuth();
  const location = useLocation();
  const [workflowLoading, setWorkflowLoading] = useState(true);
  const [workflowError, setWorkflowError] = useState('');

  useEffect(() => {
    let alive = true;
    const run = async () => {
      if (!user || !token) {
        if (alive) setWorkflowLoading(false);
        return;
      }
      try {
        setWorkflowLoading(true);
        setWorkflowError('');
        const cacheKey = `dashboard_workflow_${user.role}`;
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          if (alive) setWorkflowLoading(false);
          return;
        }
        const res = await dashboardWorkflowApi.getMyWorkflow(token);
        if (res?.data) {
          sessionStorage.setItem(cacheKey, JSON.stringify(res.data));
        }
        if (alive) setWorkflowLoading(false);
      } catch (err) {
        if (alive) {
          const message = err?.message || 'Failed to load dashboard workflow';
          const isProjectContextError = /project\s*id required/i.test(message);
          if (portal === PORTALS.HR && isProjectContextError) {
            setWorkflowLoading(false);
            return;
          }
          setWorkflowError(message);
          setWorkflowLoading(false);
        }
      }
    };
    run();
    return () => {
      alive = false;
    };
  }, [user, token]);

  useEffect(() => {
    if (!user || !token || !portal) return;
    const userId = user?._id || user?.id || 'unknown';
    const key = `${userId}:${portal}`;
    if (lastPortalEntryKey === key) return;
    lastPortalEntryKey = key;
    activityTracker.portalEnter({
      portal: String(portal).replace(/-/g, '_').toUpperCase(),
      module: 'Portal',
      page: `${titleCase(portal)} Portal`,
      route: location.pathname,
    });
  }, [user, token, portal, location.pathname]);

  if (loading) {
    return <div className="flex h-screen items-center justify-center text-neutral-700 dark:text-neutral-200">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!canAccessPortal(user, portal)) {
    return <Navigate to={defaultRolePath(user)} replace />;
  }

  if (workflowLoading) {
    return <div className="flex h-screen items-center justify-center text-neutral-700 dark:text-neutral-200">Loading workflow...</div>;
  }

  if (workflowError) {
    return (
      <div className="flex h-screen items-center justify-center px-6 text-center text-red-600">
        Failed to load dashboard workflow. Please refresh.
      </div>
    );
  }

  return children;
};

const withPortal = (PortalComponent, PageComponent) =>
  React.createElement(PortalComponent, null, React.createElement(PageComponent));

const NavigationLogger = () => {
  const location = useLocation();
  const { user, token } = useAuth();

  useEffect(() => {
    if (!user || !token) return;
    const meta = routeActivityMeta(location.pathname);
    if (!meta) return;
    activityTracker.pageView({
      ...meta,
      route: `${location.pathname}${location.search}`,
    });
  }, [location.pathname, location.search, user, token]);

  return null;
};

export default function AppRoutes() {
  const { user } = useAuth();

  // Idle-prefetch the signed-in user's portal shell chunk so first navigation is instant.
  const homePath = user ? defaultRolePath(user) : '';
  useEffect(() => {
    if (homePath) prefetchPortalShell(homePath);
  }, [homePath]);

  return (
    <Router>
      <NavigationLogger />
      <Suspense fallback={
        <div className="flex h-screen items-center justify-center bg-neutral-50 dark:bg-neutral-950">
          <div className="flex flex-col items-center gap-3">
            <Loader />
            <p className="text-sm font-medium text-neutral-500">Loading...</p>
          </div>
        </div>
      }>
      <Routes>
        <Route path="/f/:formKey" element={<PublicSalesForm />} />
        <Route path="/access-denied" element={user ? <AccessDenied /> : <Navigate to="/login" replace />} />
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={defaultRolePath(user)} replace />
            ) : (
              <LoginPage />
            )
          }
        />
        <Route
          path="/hr"
          element={
            <PortalRoute portal={PORTALS.HR}>
              <PrivateRoute roles={allow('hr')}>
                <HRLayout />
              </PrivateRoute>
            </PortalRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<HRDashboardPage />} />
          <Route path="project-overview/:projectSlug?" element={<ProjectOverviewPage portalKey="hr" portalName="HR Portal" />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="leave" element={<LeavePage />} />
          <Route path="recruitment" element={<RecruitmentPage />} />
          <Route path="performance" element={<PerformancePage />} />
          <Route path="communication" element={<CommunicationPage />} />
          <Route path="profiles" element={<HRProfilesPage />} />
          <Route path="work-updates" element={<Navigate to="/hr/tasks?view=updates" replace />} />
          <Route path="tasks" element={<HRTasksPage />} />
          <Route path="jobs" element={<DepartmentJobsPage api={hrJobsApi} portalLabel="HR" />} />
          <Route path="outsourcing" element={<HROutsourcingPage />} />
          <Route path="settings" element={<HRSettingsPage />} />
          <Route path="support" element={<HRSupportPage />} />
        </Route>

        <Route
          path="/it/dashboard"
          element={
            <PortalRoute portal={PORTALS.IT}>
              <PrivateRoute roles={allow('it')}>
                <ITLayout />
              </PrivateRoute>
            </PortalRoute>
          }
        >
          <Route index element={<ITOverviewPage />} />
          <Route path="project-overview/:projectSlug?" element={<ProjectOverviewPage portalKey="it" portalName="IT Portal" />} />
          <Route path="products" element={<ITProductsPage />} />
          <Route path="products/:projectId" element={<ITProductWorkspacePage />} />
          <Route path="tickets" element={<ITTicketsPage />} />
          <Route path="tickets/:ticketId" element={<ITTicketDetailPage />} />
          <Route path="assets" element={<ITAssetsPage />} />
          <Route path="assets/:assetId" element={<ITAssetDetailPage />} />
          <Route path="security"    element={<ITSecurityPage />} />
          <Route path="iam"         element={<ITUserAccessPage />} />
          <Route path="changes"     element={<ITChangesPage />} />
          <Route path="reports"     element={<ITReportsPage />} />
          <Route path="operations"  element={<ITOperationsPage />} />
          <Route path="tasks" element={<TaskWorkspacePage portal="it" icon="task" title="IT Tasks" description="IT heads assign and manage IT work items; team members update their own progress." manageRoles={['it_manager', 'it_admin', 'admin', 'super_admin', 'superadmin']} />} />
          <Route path="attendance" element={<DepartmentAttendancePage api={itApi} portalLabel="IT" />} />
          <Route path="team" element={<DepartmentTeamPage dept="it" />} />
          <Route path="messages" element={<DepartmentMessagesPage dept="it" />} />
          <Route path="activity"    element={<ITActivityPage />} />
          <Route path="settings"    element={<ITSettingsPage />} />
          <Route path="support" element={<ITSupportPage />} />
          <Route path="support-center" element={<ITSupportCenterPage />} />
        </Route>

        <Route
          path="/manager"
          element={
            <PortalRoute portal={PORTALS.MANAGER}>
              <PrivateRoute roles={managerRoles}>
                <ManagerLayout />
              </PrivateRoute>
            </PortalRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<ManagerDashboardPage />} />
          <Route path="projects/:projectSlug?" element={<ProjectOverviewPage portalKey="manager" portalName="Manager Portal" titleOverride="Projects" />} />
          <Route path="team" element={<ManagerTeamPage />} />
          <Route path="tasks" element={<ManagerTasksPage />} />
          <Route path="work-reviews" element={<ManagerWorkReviewsPage />} />
          <Route path="attendance" element={<DepartmentAttendancePage api={managerModulesApi} portalLabel="Team" />} />
          <Route path="leave" element={<ManagerLeavePage />} />
          <Route path="settings" element={<ManagerSettingsPage />} />
          <Route path="support" element={<ManagerSupportPage />} />
          <Route path="project-overview/:projectSlug?" element={<LegacyManagerProjectRoute />} />
        </Route>
        <Route
          path="/employee"
          element={
            <PortalRoute portal={PORTALS.EMPLOYEE}>
              <PrivateRoute roles={employeeRoles}>
                <EmployeeLayout />
              </PrivateRoute>
            </PortalRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<EmployeeDashboardPage />} />
          <Route path="project-overview/:projectSlug?" element={<ProjectOverviewPage portalKey="employee" portalName="Employee Portal" />} />
          <Route path="projects" element={<EmployeeProjectsPage />} />
          <Route path="tasks" element={<EmployeeTasksPage />} />
          <Route path="attendance" element={<EmployeeAttendancePage />} />
          <Route path="leave" element={<EmployeeLeavePage />} />
          <Route path="documents" element={<EmployeeDocumentsPage />} />
          <Route path="team" element={<EmployeeTeamPage />} />
          <Route path="profile" element={<EmployeeProfileRoute />} />
          <Route path="chat" element={<EmployeeChatPage />} />
          <Route path="jobs" element={<EmployeeJobsPage />} />
          <Route path="settings" element={<EmployeeSettingsPage />} />
          <Route path="support" element={<EmployeeSupportPage />} />
        </Route>

        <Route
          path="/law"
          element={
            <PortalRoute portal={PORTALS.LAW}>
              <PrivateRoute roles={allow('law')}>
                <LawLayout />
              </PrivateRoute>
            </PortalRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<LawHome />} />
          <Route path="settings" element={<LawSettingsPage />} />
          <Route path="support" element={<LawSupportPage />} />
          <Route path="team" element={<LawTeamPage />} />
          <Route path="messages" element={<LawMessagesPage />} />
          <Route path="compliance/policy-api" element={<LawHeadOnly><EfnbmmsPolicyPage /></LawHeadOnly>} />
          <Route path="efnbmms-policy" element={<LawHeadOnly><EfnbmmsPolicyPage /></LawHeadOnly>} />
          <Route path="project-overview/:projectSlug?" element={<ProjectOverviewPage portalKey="law" portalName="Law Portal" />} />
          <Route path="overview/projects/:projectSlug?" element={<ProjectOverviewPage portalKey="law" portalName="Law Portal" />} />
          <Route path="assigned-work" element={<LawAssignedWorkPage />} />
          <Route path="document-work" element={<LawHeadOnly><LawDocumentWorkPage /></LawHeadOnly>} />
          <Route path="tasks" element={<TaskWorkspacePage portal="law" icon="task" title="Law Tasks" description="The law head assigns and manages legal work items; team members update their own progress." manageRoles={['law_head', 'admin', 'super_admin', 'superadmin']} />} />
          <Route path="attendance" element={<DepartmentAttendancePage api={lawApi} portalLabel="Law" writeRoles={['law_head', 'admin', 'super_admin', 'superadmin']} />} />
          <Route path="jobs" element={<LawHeadOnly><DepartmentJobsPage api={lawApi} portalLabel="Law" /></LawHeadOnly>} />
          <Route path="leave" element={<EmployeeLeavePage />} />
          {/* contracts/*, documents/*, compliance/privacy-policy, compliance/ip-copyright,
              risk/disputes, overview/workflow, and the legacy flat aliases (legal-docs,
              agreements, policy, disputes, ip, work-hire, third-party, contracts) all
              resolve here intentionally: LawDashboard reads location.pathname itself
              (see moduleToSection() in components/law/LawDashboard.jsx) and renders the
              matching legal module — this catch-all is a documented decision, not a gap. */}
          <Route path="*" element={<LawHeadOnly><LawDashboardPage /></LawHeadOnly>} />
        </Route>

        <Route
          path="/finance"
          element={
            <PrivateRoute roles={allow('finance')}>
              <Navigate to="/finance/dashboard" replace />
            </PrivateRoute>
          }
        />
        <Route
          path="/finance/dashboard"
          element={
            <PortalRoute portal={PORTALS.FINANCE}>
              <PrivateRoute roles={allow('finance')}>
                <FinanceLayout />
              </PrivateRoute>
            </PortalRoute>
          }
        >
          <Route index element={<FinanceOverviewPage />} />
          <Route path="project-overview" element={<FinanceDepartmentProfilesPage />} />
          <Route path="projects/:projectSlug?" element={<ProjectOverviewPage portalKey="finance" portalName="Finance Portal" />} />
          <Route path="invoices" element={<FinanceInvoicesPage />} />
          <Route path="invoices/:invoiceId" element={<FinanceInvoiceDetailPage />} />
          <Route path="payments" element={<FinancePaymentsPage />} />
          <Route path="expenses" element={<FinanceExpensesPage />} />
          <Route path="budgets" element={<FinanceBudgetsPage />} />
          <Route path="accounting" element={<FinanceAccountingPage />} />
          <Route path="tasks" element={<TaskWorkspacePage portal="finance" icon="task" title="Finance Tasks" description="The finance head assigns and manages finance work items; team members update their own progress." manageRoles={['finance_manager', 'admin', 'super_admin', 'superadmin']} />} />
          <Route path="leave" element={<EmployeeLeavePage />} />
          <Route path="documents" element={<EmployeeDocumentsPage />} />
          <Route path="team" element={<DepartmentTeamPage dept="finance" />} />
          <Route path="messages" element={<DepartmentMessagesPage dept="finance" />} />
          <Route path="reports" element={<FinanceReportsPage />} />
          <Route path="compliance" element={<FinanceCompliancePage />} />
          <Route path="directory" element={<FinanceDirectoryPage />} />
          <Route path="activity" element={<FinanceActivityPage />} />
          <Route path="approvals" element={<FinanceApprovalsPage />} />
          <Route path="control-tower" element={<FinanceControlTowerPage />} />
          <Route path="disputes" element={<FinanceDisputesPage />} />
          <Route path="disputes/:disputeId" element={<FinanceDisputeDetailPage />} />
          <Route path="refunds" element={<FinanceRefundsPage />} />
          <Route path="non-compliance" element={<FinanceNonCompliancePage />} />
          <Route path="review" element={<FinanceReviewPage />} />
          <Route path="settings" element={<FinanceSettingsPage />} />
          <Route path="support" element={<FinanceSupportPage />} />
        </Route>

        <Route
          path="/marketing/dashboard"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('marketing')}>
                <MediaDashboardPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/marketing/dashboard/projects/:projectSlug"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('marketing')}>
                <MediaProjectDetailPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/marketing/dashboard/:section"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('marketing')}>
                <MediaDashboardPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/head/projects/:projectId"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('sales_head')}>
                <MediaHeadProjectDetailPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/head/:view?"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('sales_head')}>
                <MediaHeadDashboardPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/marketing/head/projects/:projectId"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('marketing_head')}>
                <MarketingHeadProjectDetailPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/marketing/head/:view?"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('marketing_head')}>
                <MarketingHeadDashboardPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route path="/media/*" element={<LegacyMediaRoute />} />
        <Route path="/marketing" element={<Navigate to="/marketing/dashboard" replace />} />
        <Route path="/sales" element={<Navigate to="/sales/dashboard" replace />} />

        <Route
          path="/sales/dashboard"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesDashboardPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/query"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesQueryPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/submission"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesSubmissionPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/tasks"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesTasksPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/team"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesTeamPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/messages"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesMessagesPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/attendance"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesAttendancePage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/profile"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesProfilePage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/settings"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesSettingsPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/support"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesSupportPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/sales/project-overview/:projectSlug?"
          element={
            <PortalRoute portal={PORTALS.MEDIA}>
              <PrivateRoute roles={allow('media_sales')}>
                <SalesProjectOverviewPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminDashboardPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminUsersPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/super-admin"
          element={
            <PortalRoute portal={PORTALS.SUPER_ADMIN}>
              <PrivateRoute roles={['super_admin', 'superadmin']}>
                {withPortal(AdminLayout, SuperAdminDashboardPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/control-center"
          element={<Navigate to="/admin/super-admin" replace />}
        />
        <Route
          path="/admin/projects"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminProjectsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/projects/:projectCode"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, () => <HostedProjectWorkspacePage portal="admin" />)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        {['', 'overview', 'projects', 'projects/:providerProjectId', 'settings', 'services', 'services/clients', 'services/projects', 'services/:serviceId', 'products', 'products/:productId', 'products/:productId/overview', 'products/:productId/settings', 'products/:productId/users', 'products/:productId/subscriptions', 'products/:productId/plans', 'subscriptions', 'subscriptions/:subscriptionId', 'crm/users', 'crm/customers', 'crm/customers/:customerId', 'crm/support', 'crm/support/:ticketId', 'crm/analytics', 'crm/activity', 'integrations', 'integrations/:integrationId', 'sync-jobs', 'sync-history'].map((path) => (
          <Route key={`yarrowtech-admin-${path}`} path={`/admin/projects/YARROWTECH${path ? '/' + path : ''}`} element={
            <PortalRoute portal={PORTALS.ADMIN}><PrivateRoute roles={adminRoles}>{withPortal(AdminLayout, YarrowtechWorkspacePage)}</PrivateRoute></PortalRoute>
          } />
        ))}
        {[':module', 'products/:productId', 'products/:productId/:view'].map((path) => (
          <Route key={`project-workspace-${path}`} path={`/admin/projects/:projectCode/${path}`} element={
            <PortalRoute portal={PORTALS.ADMIN}><PrivateRoute roles={adminRoles}>{withPortal(AdminLayout, () => <HostedProjectWorkspacePage portal="admin" />)}</PrivateRoute></PortalRoute>
          } />
        ))}
        <Route
          path="/yarrowtech/overview"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, () => <YarrowtechWorkspacePage section="overview" />)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        {[
          'services',
          'services/:serviceId',
          'services/clients',
          'services/projects',
          'products',
          'products/:productId',
          'products/:productId/overview',
          'products/:productId/settings',
          'products/:productId/users',
          'products/:productId/subscriptions',
          'products/:productId/plans',
          'subscriptions',
          'subscriptions/:subscriptionId',
          'crm/users',
          'crm/customers',
          'crm/customers/:customerId',
          'crm/support',
          'crm/support/:ticketId',
          'crm/analytics',
          'crm/activity',
          'admin/integrations',
          'admin/integrations/:integrationId',
          'admin/sync-jobs',
          'integrations',
          'integrations/:integrationId',
          'sync-jobs',
          'sync-history',
          'settings',
          'projects',
          'projects/:providerProjectId',
        ].map((path) => (
          <Route
            key={`yarrowtech-${path}`}
            path={`/yarrowtech/${path}`}
            element={
              <PortalRoute portal={PORTALS.ADMIN}>
                <PrivateRoute roles={adminRoles}>
                  {withPortal(AdminLayout, YarrowtechWorkspacePage)}
                </PrivateRoute>
              </PortalRoute>
            }
          />
        ))}
        <Route
          path="/admin/efnbmms-admin-management"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, OutsourcingEfnbmmsAdminManagementPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/edifyeight-teachers"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, OutsourcingEdifyEightWorkspacePage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route path="/admin/efnbmms-teachers" element={<Navigate to="/admin/efnbmms-admin-management" replace />} />
        <Route
          path="/admin/departments"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminDepartmentsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/security"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminSecurityPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/system-logs"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminSystemLogsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/reports"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminReportsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/workflows"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminWorkflowsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/outsourcing/login"
          element={
            user ? (
              <Navigate to={defaultRolePath(user)} replace />
            ) : (
              <LoginPage loginMode="outsourcing" />
            )
          }
        />
        <Route
          path="/admin/outsourcing"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                <Navigate to="/admin/outsourcing/dashboard" replace />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/outsourcing/dashboard"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminOutsourcingDashboardPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/outsourcing/freelancers"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminOutsourcingFreelancersPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/outsourcing/jobs"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminOutsourcingJobsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/outsourcing/contracts"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminOutsourcingContractsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/outsourcing/reports"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminOutsourcingReportsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />

        <Route
          path="/admin/outsourcing/support"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminOutsourcingSupportPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/support"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminSupportPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/support-center"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminSupportCenterPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        {/* CRM Management — Media & Marketing only, centralized under Admin */}
        <Route
          path="/admin/api-management/*"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, ApiManagementPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/crm"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminCRMPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        {MODULES_CRM.map((id) => (
          <Route
            key={`crm-${id}`}
            path={`/admin/crm/${id}`}
            element={
              <PortalRoute portal={PORTALS.ADMIN}>
                <PrivateRoute roles={adminRoles}>
                  {withPortal(AdminLayout, AdminCRMPage)}
                </PrivateRoute>
              </PortalRoute>
            }
          />
        ))}
        <Route
          path="/admin/digital-portfolio"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminPortfolioPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/digital-portfolio/:portfolioId/category/:categoryId"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, PortfolioCategoryWorkspacePage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/digital-portfolio/:portfolioId/category/:categoryId/asset/:assetId"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, PortfolioAssetDetailPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminSettingsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />

        <Route
          path="/outsourcing"
          element={
            <OutsourcingRoute>
              <OutsourcingLayout />
            </OutsourcingRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<OutsourcingDashboardPage />} />
          <Route path="projects" element={<OutsourcingProjectsPage />} />
          <Route path="projects/:projectCode" element={<HostedProjectWorkspacePage portal="outsourcing" />} />
          <Route path="efnbmms-admin-management" element={<OutsourcingEfnbmmsAdminManagementPage />} />
          <Route path="edifyeight" element={<OutsourcingEdifyEightWorkspacePage />} />
          <Route path="edifyeight-teachers" element={<OutsourcingEdifyEightTeachersPage />} />
          <Route path="efnbmms-teachers" element={<Navigate to="/outsourcing/efnbmms-admin-management" replace />} />
          <Route path="jobs" element={<OutsourcingJobsPage />} />
          <Route path="contracts" element={<OutsourcingContractsPage />} />
          <Route path="time-logs" element={<OutsourcingTimeLogsPage />} />
          <Route path="tasks" element={<TaskWorkspacePage portal="outsourcing" icon="task" title="Outsourcing Tasks" description="Work assigned to you by any portal you are associated with. Update status and progress as you go." manageRoles={['admin', 'super_admin', 'superadmin', 'hr']} />} />
          <Route path="assigned-work" element={<LawAssignedWorkPage />} />
          <Route path="attendance" element={<DepartmentAttendancePage api={outsourcingModulesApi} portalLabel="Outsourcing" />} />
          <Route path="recruitment" element={<DepartmentJobsPage api={outsourcingModulesApi} portalLabel="Outsourcing Recruitment" />} />
          <Route path="profile" element={<OutsourcingProfilePage />} />
          <Route path="activity" element={<OutsourcingActivityPage />} />
          <Route path="payments" element={<OutsourcingPaymentsPage />} />
          <Route path="settings" element={<OutsourcingSettingsPage />} />
          <Route path="support" element={<OutsourcingSupportPage />} />
        </Route>

        <Route
          path="/ceo/project-overview/:projectSlug?"
          element={
            <PortalRoute portal={PORTALS.CEO}>
              <PrivateRoute roles={allow('ceo')}>
                <CEOPortalLayout key="projectOverview" initialView="projectOverview" />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/ceo/dashboard"
          element={
            <PortalRoute portal={PORTALS.CEO}>
              <PrivateRoute roles={allow('ceo')}>
                <CEOPortalLayout />
              </PrivateRoute>
            </PortalRoute>
          }
        />

        {/* Deep link straight to the Marketing Analytics module. The CEO portal renders
            its modules as internal views rather than nested routes, so this mounts the
            same portal shell with that view pre-selected — the sidebar, guards and layout
            behave identically to arriving via /ceo/dashboard. */}
        <Route
          path="/ceo/marketing-analytics"
          element={
            <PortalRoute portal={PORTALS.CEO}>
              <PrivateRoute roles={allow('ceo')}>
                <CEOPortalLayout initialView="marketingAnalytics" />
              </PrivateRoute>
            </PortalRoute>
          }
        />

        {/* The full-screen geographic map. Deliberately outside CEOPortalLayout: the map
            takes the whole viewport and its controls float over it, so the portal chrome
            would only compete for the space. The same portal and role guards still apply. */}
        <Route
          path="/ceo/marketing-map"
          element={
            <PortalRoute portal={PORTALS.CEO}>
              <PrivateRoute roles={allow('ceo')}>
                <CEOMarketingMapPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />

        {/* ── Legal Document Management — Admin ── */}
        <Route
          path="/admin/legal-approvals"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminLegalApprovals)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/marketing-analytics"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminMarketingAnalytics)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/marketing-map"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                <CEOMarketingMapPage />
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/legal-docs"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminLegalRegistryPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />
        <Route
          path="/admin/legal-library"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminLegalLibraryPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />

        {/* ── Sales Query Submissions — Admin ── */}
        <Route
          path="/admin/sales-submissions"
          element={
            <PortalRoute portal={PORTALS.ADMIN}>
              <PrivateRoute roles={adminRoles}>
                {withPortal(AdminLayout, AdminSalesSubmissionsPage)}
              </PrivateRoute>
            </PortalRoute>
          }
        />

        {/* Digital Portfolios — read-only, any authenticated user across every portal.
            Admin-only CRUD lives at /admin/digital-portfolio. */}
        <Route
          path="/portfolios"
          element={
            <PrivateRoute>
              <PortfolioViewerPage />
            </PrivateRoute>
          }
        />

        <Route path="/" element={<Navigate to={user ? defaultRolePath(user) : '/login'} replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
    </Router>
  );
}
