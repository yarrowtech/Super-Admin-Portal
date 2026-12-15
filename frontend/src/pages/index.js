import React, { lazy } from 'react';

// ── Eager: tiny pages needed before auth check ──────────────────────────────
export { default as LoginPage } from '../components/common/Login';
export { default as NotFoundPage } from '../components/404/NotFound';

// ── HR portal ────────────────────────────────────────────────────────────────
export const HRDashboardPage     = lazy(() => import('../components/hr/HRDashboard'));
export const HRTasksPage         = lazy(() => import('../components/hr/HRTaskManagement'));
export const HRProfilesPage      = lazy(() => import('../components/hr/HRProfiles'));
export const HROutsourcingPage   = lazy(() => import('../components/hr/HROutsourcingPage'));

export const AttendancePage   = lazy(() => import('../components/hr/pages/AttendancePage'));
export const LeavePage        = lazy(() => import('../components/hr/pages/LeavePage'));
export const RecruitmentPage  = lazy(() => import('../components/hr/pages/RecruitmentPage'));
export const PerformancePage  = lazy(() => import('../components/hr/pages/PerformancePage'));
export const CommunicationPage = lazy(() => import('../components/hr/pages/CommunicationPage'));

// ── Shared department modules (Tasks / Attendance / Jobs) ──────────────────
// One shared workspace/page reused across IT, Finance, Law (and HR for Jobs)
// — only the `portal`/`api`/`portalLabel` props differ per caller.
export const TaskWorkspacePage        = lazy(() => import('../features/tasks/TaskWorkspace'));
export const DepartmentAttendancePage = lazy(() => import('../components/shared/DepartmentAttendance'));
export const DepartmentJobsPage       = lazy(() => import('../components/shared/DepartmentJobs'));

// ── Admin portal ─────────────────────────────────────────────────────────────
export const AdminDashboardPage          = lazy(() => import('../components/admin/AdminDashboardEnterprise'));
export const SuperAdminDashboardPage = lazy(() => import('../components/admin/SuperAdminDashboard'));
export const AdminProjectsPage           = lazy(() => import('../components/admin/AdminProjectsPage'));
export const AdminPortfolioPage          = lazy(() => import('../components/admin/AdminPortfolioPage'));
export const AdminCRMPage                = lazy(() => import('../components/admin/crm/AdminCRMPage'));
export const HostedProjectWorkspacePage  = lazy(() => import('../components/shared/HostedProjectWorkspacePage'));
export const AdminDepartmentsPage        = lazy(() => import('../components/admin/DepartmentsOverview'));
export const AdminSecurityPage           = lazy(() => import('../components/admin/SecurityMonitoring'));
export const AdminSystemLogsPage         = lazy(() => import('../components/admin/SystemLogsPage'));
export const AdminReportsPage            = lazy(() => import('../components/admin/ReportsAnalytics'));
export const AdminWorkflowsPage          = lazy(() => import('../components/admin/WorkflowManagement'));
export const AdminUsersPage              = lazy(() => import('../components/admin/UserRoleManagement'));

// ── Admin — Outsourcing sub-pages (named exports from barrel) ─────────────────
export const AdminOutsourcingDashboardPage  = lazy(() => import('../components/admin/AdminOutsourcingPages').then(m => ({ default: m.AdminOutsourcingDashboardPage })));
export const AdminOutsourcingFreelancersPage = lazy(() => import('../components/admin/AdminOutsourcingPages').then(m => ({ default: m.AdminOutsourcingFreelancersPage })));
export const AdminOutsourcingJobsPage       = lazy(() => import('../components/admin/AdminOutsourcingPages').then(m => ({ default: m.AdminOutsourcingJobsPage })));
export const AdminOutsourcingContractsPage  = lazy(() => import('../components/admin/AdminOutsourcingPages').then(m => ({ default: m.AdminOutsourcingContractsPage })));
export const AdminOutsourcingReportsPage    = lazy(() => import('../components/admin/AdminOutsourcingPages').then(m => ({ default: m.AdminOutsourcingReportsPage })));
export const AdminOutsourcingSupportPage    = lazy(() => import('../components/admin/AdminOutsourcingPages').then(m => ({ default: m.AdminOutsourcingSupportPage })));

// ── Outsourcing portal (named exports from barrel) ────────────────────────────
export const OutsourcingDashboardPage    = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingDashboardPage })));
export const OutsourcingJobsPage         = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingJobsPage })));
export const OutsourcingContractsPage    = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingContractsPage })));
export const OutsourcingTimeLogsPage     = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingTimeLogsPage })));
export const OutsourcingProfilePage      = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingProfilePage })));
export const OutsourcingActivityPage     = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingActivityPage })));
export const OutsourcingInvoicesPage     = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingInvoicesPage })));
export const OutsourcingPaymentsPage     = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingPaymentsPage })));
export const OutsourcingNotificationsPage = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingNotificationsPage })));
export const OutsourcingSettingsPage     = lazy(() => import('../components/outsourcing/OutsourcingPages').then(m => ({ default: m.OutsourcingSettingsPage })));
export const OutsourcingSupportPage      = lazy(() => import('../components/outsourcing/OutsourcingSupportPage'));

export const OutsourcingProjectsPage = lazy(() => import('../components/outsourcing/OutsourcingProjectsPage'));
export const OutsourcingEfnbmmsAdminManagementPage = lazy(() => import('../components/outsourcing/OutsourcingEfnbmmsAdminManagementPage'));
export const OutsourcingEdifyEightWorkspacePage = lazy(() => import('../components/outsourcing/OutsourcingEdifyEightWorkspacePage'));
export const OutsourcingEdifyEightTeachersPage = lazy(() => import('../components/outsourcing/OutsourcingEdifyEightTeachersPage'));

// ── Media portal ─────────────────────────────────────────────────────────────
export const MediaDashboardPage = lazy(() => import('../components/media/MediaPortal'));
export const MediaPortalPage    = MediaDashboardPage;
export const MediaProjectDetailPage = lazy(() => import('../components/media/MediaProjectDetail'));
// The head portal shell is shared by both departments and selects its labels,
// accent and route prefix from the `department` prop — bound here so each route
// gets the right one.
export const MediaHeadDashboardPage = lazy(() => import('../components/media/head/MediaHeadPortal').then(m => ({ default: () => React.createElement(m.default, { department: 'sales' }) })));
export const MediaHeadProjectDetailPage = lazy(() => import('../components/media/head/MediaHeadProjectDetail'));
export const MarketingHeadDashboardPage = lazy(() => import('../components/media/head/MediaHeadPortal').then(m => ({ default: () => React.createElement(m.default, { department: 'marketing' }) })));
export const MarketingHeadProjectDetailPage = lazy(() => import('../components/media/head/MediaHeadProjectDetail'));
export const ProjectOverviewPage = lazy(() => import('../components/shared/ProjectOverviewPage'));

// Employee portal
export const EmployeeDashboardPage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeDashboardPage })));
export const EmployeeTasksPage = lazy(() => import('../components/employee/EmployeeTasksBoardPage'));
export const EmployeeProjectsPage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeProjectsPage })));
export const EmployeeJobsPage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeJobsPage })));
export const EmployeeAttendancePage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeAttendancePage })));
export const EmployeeLeavePage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeLeavePage })));
export const EmployeeTeamPage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeTeamPage })));
export const EmployeeDocumentsPage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeDocumentsPage })));
export const EmployeeProfileRoute = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeProfileRoute })));
export const EmployeeChatPage = lazy(() => import('../components/employee/EmployeeWorkspacePages').then(m => ({ default: m.EmployeeChatPage })));
export const ManagerDashboardPage = lazy(() => import('../components/manager/ManagerWorkspacePages').then(m => ({ default: m.ManagerDashboardPage })));
export const ManagerTeamPage = lazy(() => import('../components/manager/ManagerWorkspacePages').then(m => ({ default: m.ManagerTeamPage })));
export const ManagerTasksPage = lazy(() => import('../components/manager/ManagerTasksBoardPage'));
export const ManagerWorkReviewsPage = lazy(() => import('../components/manager/ManagerWorkspacePages').then(m => ({ default: m.ManagerWorkReviewsPage })));
export const ManagerLeavePage = lazy(() => import('../components/manager/ManagerWorkspacePages').then(m => ({ default: m.ManagerLeavePage })));

// ── Department portals ────────────────────────────────────────────────────────
export const SalesDashboardPage    = lazy(() => import('../components/media/MediaSalesPortal'));
export const SalesQueryPage        = lazy(() => import('../components/media/SalesQueryPage'));
export const SalesSubmissionPage   = lazy(() => import('../components/media/SalesSubmissionsPage'));
export const SalesProjectOverviewPage = lazy(() => import('../components/media/SalesProjectOverviewPage'));
export const SalesProfilePage = lazy(() => import('../components/media/SalesProfilePage'));

// ── Law portal ────────────────────────────────────────────────────────────────
export const LegalDocManagementPage  = lazy(() => import('../components/law/pages/LegalDocumentManagementPage'));
export const LSWLegalLibraryPage     = lazy(() => import('../components/law/LSWLegalLibrary'));
export const AdminLegalRegistryPage  = lazy(() => import('../components/admin/AdminLegalRegistry'));
export const AdminLegalLibraryPage   = lazy(() => import('../components/law/LSWLegalLibrary'));
export const LawContractsPage        = lazy(() => import('../components/law/LawContractsPage'));

// ── Law portal — dashboard/settings/support/policy-api ─────────────────────
export const LawDashboardPage  = lazy(() => import('../components/law/LawDashboard'));
export const LawTeamPage       = lazy(() => import('../components/shared/DepartmentCollabPages').then(m => ({ default: m.LawTeamPage })));
export const LawMessagesPage   = lazy(() => import('../components/shared/DepartmentCollabPages').then(m => ({ default: m.LawMessagesPage })));
export const DepartmentTeamPage = lazy(() => import('../components/shared/DepartmentCollabPages').then(m => ({ default: m.DepartmentTeamPage })));
export const DepartmentMessagesPage = lazy(() => import('../components/shared/DepartmentCollabPages').then(m => ({ default: m.DepartmentMessagesPage })));
export const LawSettingsPage   = lazy(() => import('../components/law/LawSettingsPage'));
export const LawSupportPage    = lazy(() => import('../components/law/LawSupportPage'));
export const EfnbmmsPolicyPage = lazy(() => import('../components/law/EfnbmmsPolicyPage'));
export const AdminSalesSubmissionsPage = lazy(() => import('../components/admin/AdminSalesSubmissions'));

// ── IT portal ────────────────────────────────────────────────────────────────
export const ITDashboard    = lazy(() => import('../components/it/ITDashboard'));
export const ITDashboardPage = ITDashboard;

export const ITOverviewPage        = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITOverviewPage })));
export const ITProductsPage        = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITProductsPage })));
export const ITProductWorkspacePage = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITProductWorkspacePage })));
export const ITTicketsPage         = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITTicketsPage })));
export const ITTicketDetailPage    = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITTicketDetailPage })));
export const ITAssetsPage          = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITAssetsPage })));
export const ITAssetDetailPage     = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITAssetDetailPage })));
export const ITOperationsPage      = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITOperationsPage })));
export const ITActivityPage        = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITActivityPage })));
export const ITSecurityPage        = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITSecurityPage })));
export const ITUserAccessPage      = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITUserAccessPage })));
export const ITChangesPage         = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITChangesPage })));
export const ITReportsPage         = lazy(() => import('../components/it/ITWorkspacePages').then(m => ({ default: m.ITReportsPage })));
export const ITSettingsPage        = lazy(() => import('../components/it/ITSettingsPage'));
export const ITSupportCenterPage   = lazy(() => import('../components/admin/AdminSupportCenter'));

// ── CEO portal ───────────────────────────────────────────────────────────────
// The geographic map is its own route rather than a view inside the CEO portal shell: it
// uses the whole viewport, so the portal's sidebar and header would only shrink it.
export const CEOMarketingMapPage   = lazy(() => import('../components/ceo/marketing/CEOMarketingMapPage'));

// ── Finance portal ───────────────────────────────────────────────────────────
export const FinanceOverviewPage        = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceOverviewPage })));
export const FinanceDepartmentProfilesPage = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceDepartmentProfilesPage })));
export const FinanceInvoicesPage        = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceInvoicesPage })));
export const FinanceInvoiceDetailPage   = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceInvoiceDetailPage })));
export const FinancePaymentsPage        = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinancePaymentsPage })));
export const FinanceExpensesPage        = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceExpensesPage })));
export const FinanceBudgetsPage         = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceBudgetsPage })));
export const FinanceAccountingPage      = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceAccountingPage })));
export const FinanceReportsPage         = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceReportsPage })));
export const FinanceCompliancePage      = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceCompliancePage })));
export const FinanceDirectoryPage       = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceDirectoryPage })));
export const FinanceActivityPage        = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceActivityPage })));
export const FinanceApprovalsPage       = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceApprovalsPage })));
// Control Tower and Risk & Recovery live in their own chunk.
export const FinanceControlTowerPage    = lazy(() => import('../components/finance/FinanceRiskPages').then(m => ({ default: m.FinanceControlTowerPage })));
export const FinanceDisputesPage        = lazy(() => import('../components/finance/FinanceRiskPages').then(m => ({ default: m.FinanceDisputesPage })));
export const FinanceDisputeDetailPage   = lazy(() => import('../components/finance/FinanceRiskPages').then(m => ({ default: m.FinanceDisputeDetailPage })));
export const FinanceRefundsPage         = lazy(() => import('../components/finance/FinanceRiskPages').then(m => ({ default: m.FinanceRefundsPage })));
export const FinanceNonCompliancePage   = lazy(() => import('../components/finance/FinanceRiskPages').then(m => ({ default: m.FinanceNonCompliancePage })));
export const FinanceReviewPage          = lazy(() => import('../components/finance/FinanceWorkspacePages').then(m => ({ default: m.FinanceReviewPage })));
export const FinanceSettingsPage        = lazy(() => import('../components/finance/FinanceSettingsPage'));
export const FinanceSupportPage         = lazy(() => import('../components/finance/FinanceSupportPage'));

// ── Shared Settings & Support pages ──────────────────────────────────────────
export const EmployeeSettingsPage = lazy(() => import('../components/employee/EmployeeSettingsPage'));
export const ManagerSettingsPage  = lazy(() => import('../components/manager/ManagerSettingsPage'));
export const SalesSettingsPage    = lazy(() => import('../components/media/SalesSettingsPage'));
export const HRSettingsPage        = lazy(() => import('../components/hr/HRSettingsPage'));
export const HRSupportPage         = lazy(() => import('../components/hr/HRSupportPage'));
export const EmployeeSupportPage   = lazy(() => import('../components/employee/EmployeeSupportPage'));
export const ManagerSupportPage    = lazy(() => import('../components/manager/ManagerSupportPage'));
export const SalesSupportPage      = lazy(() => import('../components/media/SalesSupportPage'));
export const ITSupportPage         = lazy(() => import('../components/it/ITSupportPage'));
export const AdminSupportPage      = lazy(() => import('../components/admin/AdminSupportPage'));

// ── Admin Support Center & Settings ──────────────────────────────────────────
export const AdminSupportCenterPage = lazy(() => import('../components/admin/AdminSupportCenter'));
export const AdminSettingsPage      = lazy(() => import('../components/admin/AdminSettingsPage'));

// ── Digital Portfolios (cross-portal read-only viewer) ───────────────────────
export const PortfolioViewerPage    = lazy(() => import('../components/shared/PortfolioViewerPage'));

// ── Digital Portfolios — hierarchy workspace (Foundation phase) ──────────────
export const PortfolioCategoryWorkspacePage = lazy(() => import('../components/admin/portfolio/CategoryWorkspacePage'));
export const PortfolioAssetDetailPage       = lazy(() => import('../components/admin/portfolio/AssetDetailPage'));

// ── Media sales — shared Tasks / Attendance modules ─────────────────────────
export const SalesTasksPage      = lazy(() => import('../components/media/SalesModulePages').then((m) => ({ default: m.SalesTasksPage })));
export const SalesTeamPage = lazy(() => import('../components/media/SalesModulePages').then((m) => ({ default: m.SalesTeamPage })));
export const SalesMessagesPage = lazy(() => import('../components/media/SalesModulePages').then((m) => ({ default: m.SalesMessagesPage })));
export const SalesAttendancePage = lazy(() => import('../components/media/SalesModulePages').then((m) => ({ default: m.SalesAttendancePage })));
