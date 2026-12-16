import React, { Suspense, lazy, useMemo } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MediaHeadSidebar from './MediaHeadSidebar';
import { buildMenuGroups } from './headNavigation';
import { useSidebar } from '../../../context/SidebarContext';
import MobilePortalNav from '../../common/MobilePortalNav';
import { salesModulesApi, marketingModulesApi } from '../../../services/departmentModules';
import { DepartmentTeamPage, DepartmentMessagesPage } from '../../shared/DepartmentCollabPages';
import { getDepartmentTheme } from '../departmentTheme';

const MarketingDashboard = lazy(() => import('../MediaDashboard'));
const DigitalLibrary = lazy(() => import('../DigitalLibrary'));
const CampaignPerformance = lazy(() => import('./MediaHeadCampaignPerformance'));
const MediaHeadAssets = lazy(() => import('./MediaHeadAssets'));
const MediaHeadDashboard = lazy(() => import('./MediaHeadDashboard'));
const MediaHeadProjectList = lazy(() => import('./MediaHeadProjectList'));
const MediaHeadProjectOverview = lazy(() => import('./MediaHeadProjectOverview'));
const MediaHeadTeamAnalytics = lazy(() => import('./MediaHeadTeamAnalytics'));
const MediaHeadDeadlineCenter = lazy(() => import('./MediaHeadDeadlineCenter'));
const MediaHeadApprovalCenter = lazy(() => import('./MediaHeadApprovalCenter'));
const MediaHeadActivityFeed = lazy(() => import('./MediaHeadActivityFeed'));
// Workspace pages take their department labels from the active theme so the
// Sales Head and Marketing Head shells can share one implementation.
// The imported component is bound to a capitalized name: JSX treats a
// lowercase tag (e.g. <m.default />) as a literal HTML element, not a component.
// Each factory resolves the module to a component that already carries this
// department's labels, so the shell below can render it directly. Props are
// bound with createElement rather than JSX: the tag would otherwise have to be
// a capitalized local, which reads worse inside a nested arrow.
const withProps = (importer, props) =>
  lazy(() => importer().then((mod) => ({ default: () => React.createElement(mod.default, props) })));

const makeTasksPage = (theme) => withProps(() => import('../../../features/tasks/TaskWorkspace'), {
  portal: theme.key,
  icon: 'task',
  title: `${theme.label} Tasks`,
  description: 'Assign, track, and close work items.',
  manageRoles: [theme.headRole, 'admin', 'super_admin', 'superadmin'],
});
const makeAttendancePage = (theme) => withProps(() => import('../../shared/DepartmentAttendance'), { api: theme.key === 'marketing' ? marketingModulesApi : salesModulesApi, portalLabel: theme.label });
const makeJobsPage = (theme) => withProps(() => import('../../shared/DepartmentJobs'), { api: theme.key === 'marketing' ? marketingModulesApi : salesModulesApi, portalLabel: theme.label });
const makeSettingsPage = (theme) => withProps(() => import('../../shared/PortalSettingsPage'), { portalLabel: theme.headLabel, accentColor: theme.accent });
const makeSupportPage = (theme) => withProps(() => import('../../shared/PortalSupportPage'), { portal: 'media', portalLabel: theme.headLabel, accentColor: theme.accent });

const buildMobileItems = (department) => [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  department === 'marketing'
    ? { key: 'projects', label: 'Campaigns', icon: 'campaign' }
    : { key: 'projects', label: 'Projects', icon: 'folder_copy' },
  { key: 'assets', label: 'Digital Asset Management', icon: 'perm_media' },
  { key: 'overview', label: 'Overview', icon: 'table_view' },
  { key: 'team-analytics', label: 'Team Analytics', icon: 'insights' },
  { key: 'deadlines', label: 'Deadlines', icon: 'event_upcoming' },
  { key: 'approvals', label: 'Approvals', icon: 'fact_check' },
  { key: 'activity', label: 'Activity', icon: 'history' },
  { key: 'tasks', label: 'Tasks', icon: 'task' },
  { key: 'attendance', label: 'Attendance', icon: 'calendar_month' },
  { key: 'jobs', label: 'Jobs', icon: 'work_outline' },
  { key: 'team', label: 'Team', icon: 'group' },
  { key: 'messages', label: 'Messages', icon: 'forum' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
  { key: 'support', label: 'Support', icon: 'support_agent' },
];



const MediaHeadPortal = ({ department = 'sales' }) => {
  const { collapsed } = useSidebar();
  const navigate = useNavigate();
  const { view = 'dashboard' } = useParams();
  const theme = getDepartmentTheme(department);
  const marketing = department === 'marketing';
  const [params] = useSearchParams();
  const mediaHeadMobileItems = useMemo(() => {
    const items = buildMobileItems(department);
    if (!marketing) return items;
    return [...buildMenuGroups(department).flatMap(group => group.items), ...items.filter(item => ['settings', 'support'].includes(item.key))];
  }, [department, marketing]);
  const validViews = new Set(mediaHeadMobileItems.map(item => item.key).filter(key => !key.includes(':')));
  // Lazy page factories are memoized per department: rebuilding them on every
  // render would remount the lazy component and refetch on each keystroke.
  const Pages = useMemo(() => ({
    Tasks: makeTasksPage(theme),
    Attendance: makeAttendancePage(theme),
    Jobs: makeJobsPage(theme),
    Settings: makeSettingsPage(theme),
    Support: makeSupportPage(theme),
  }), [theme]);
  const currentView = validViews.has(view) ? view : 'dashboard';
  const libraryKey = params.get('workspace') ? 'workspace:' + params.get('workspace')
    : params.get('category') ? 'library:' + params.get('category') : 'library';
  const activeKey = currentView === 'library' ? libraryKey : currentView;
  const setCurrentView = (nextView) => {
    if (marketing && (nextView === 'library' || nextView.startsWith('library:') || nextView.startsWith('workspace:'))) {
      const query = new URLSearchParams();
      if (params.get('project')) query.set('project', params.get('project'));
      const [group, key] = nextView.split(':');
      if (key) query.set(group === 'workspace' ? 'workspace' : 'category', key);
      navigate({ pathname: theme.headBasePath + '/library', search: query.toString() });
      return;
    }
    const safeView = validViews.has(nextView) ? nextView : 'dashboard';
    navigate(`${theme.headBasePath}/${safeView}`);
  };

  const renderContent = () => {
    switch (currentView) {
      case 'campaigns':
        return <CampaignPerformance />;
      case 'library':
        return <DigitalLibrary />;
      case 'dashboard':
        if (marketing) {
          return <MarketingDashboard onSectionChange={section => setCurrentView(
            section === 'content' ? 'library:content' : section === 'assets' ? 'library' : section
          )} />;
        }
        return <MediaHeadDashboard onNavigate={setCurrentView} />;
      case 'projects':
        return <MediaHeadProjectList basePath={theme.headBasePath} />;
      case 'assets':
        return <MediaHeadAssets basePath={theme.headBasePath} />;
      case 'overview':
        return <MediaHeadProjectOverview basePath={theme.headBasePath} />;
      case 'team-analytics':
        return <MediaHeadTeamAnalytics />;
      case 'deadlines':
        return <MediaHeadDeadlineCenter basePath={theme.headBasePath} />;
      case 'approvals':
        return <MediaHeadApprovalCenter />;
      case 'activity':
        return <MediaHeadActivityFeed />;
      case 'tasks':
        return <Pages.Tasks />;
      case 'attendance':
        return <Pages.Attendance />;
      case 'jobs':
        return <Pages.Jobs />;
      case 'team':
        return <DepartmentTeamPage dept={department} />;
      case 'messages':
        return <DepartmentMessagesPage dept={department} homePath={`${theme.headBasePath}/dashboard`} />;
      case 'settings':
        return <Pages.Settings />;
      case 'support':
        return <Pages.Support />;
      default:
        return <MediaHeadDashboard onNavigate={setCurrentView} />;
    }
  };

  if (view && !validViews.has(view)) {
    return <Navigate to={`${theme.headBasePath}/dashboard`} replace />;
  }

  return (
    <div
      className="portal-shell relative flex min-h-screen w-full font-display bg-background-light text-neutral-800 dark:bg-background-dark dark:text-neutral-100"
      data-role="media"
      data-department={department}
    >
      <div className="flex h-full w-full">
        <MobilePortalNav
          title={theme.headPortalTitle}
          subtitle="Department Control"
          icon={theme.headIcon}
          items={mediaHeadMobileItems.map((item) => ({
            ...item,
            active: activeKey === item.key,
            onClick: () => setCurrentView(item.key),
          }))}
        />
        <MediaHeadSidebar currentView={activeKey} onViewChange={setCurrentView} department={department} />
        <div className={`portal-content flex-1 overflow-x-hidden pt-16 transition-[margin] duration-300 ease-out-expo md:pt-0 ${collapsed ? 'md:ml-16' : 'md:ml-64'}`}>
          <Suspense fallback={<div className="m-4 h-72 animate-pulse rounded-xl bg-neutral-200 dark:bg-neutral-800" />}>
            {renderContent()}
          </Suspense>
        </div>
      </div>
    </div>
  );
};

export default MediaHeadPortal;
