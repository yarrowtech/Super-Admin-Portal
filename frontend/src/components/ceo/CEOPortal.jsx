import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import CEOSidebar from './CEOSidebar';
import { useSidebar } from '../../context/SidebarContext';
const CEODashboard = lazy(() => import('./CEODashboard'));
const CEOReports = lazy(() => import('./CEOReports'));
const CEOEmployees = lazy(() => import('./CEOEmployees'));
const DepartmentStats = lazy(() => import('./DepartmentStats'));
const CEOProjectUpdates = lazy(() => import('./CEOProjectUpdates'));
const CEORevenueAnalytics = lazy(() => import('./CEORevenueAnalytics'));
const CEOProductInsights = lazy(() => import('./CEOProductInsights'));
const CEOMediaAnalysis = lazy(() => import('./CEOMediaAnalysis'));
const CEOSalesQueryAnalyticsPage = lazy(() => import('./CEOSalesQueryAnalyticsPage'));
// Own chunk: this page pulls in Leaflet, which should not weigh down the other views.
const CEOMarketingAnalytics = lazy(() => import('./marketing/CEOMarketingAnalytics'));
const CEONotifications = lazy(() => import('./CEONotifications'));
const ProjectOverviewPage = lazy(() => import('../shared/ProjectOverviewPage'));
import { NotificationProvider } from '../../context/NotificationContext';
import MobilePortalNav from '../common/MobilePortalNav';

const ceoMobileItems = [
  { key: 'dashboard', label: 'Overview Dashboard', icon: 'dashboard' },
  { key: 'projectOverview', label: 'Project Overview', icon: 'folder_copy' },
  { key: 'revenueAnalytics', label: 'Revenue Analytics', icon: 'payments' },
  { key: 'productInsights', label: 'Product Insights', icon: 'insights' },
  { key: 'employees', label: 'Employee Analytics', icon: 'groups' },
  { key: 'departmentStats', label: 'Department Insights', icon: 'monitoring' },
  { key: 'mediaAnalysis', label: 'Marketing Production Analysis', icon: 'analytics' },
  { key: 'marketingAnalytics', label: 'Marketing Analytics', icon: 'trending_up' },
  { key: 'salesQueryAnalytics', label: 'Sales Query Analytics', icon: 'query_stats' },
  { key: 'reports', label: 'Reports', icon: 'summarize' },
  { key: 'projectUpdates', label: 'Project Updates', icon: 'update' },
  { key: 'notifications', label: 'Notifications', icon: 'notifications' },
];

// `initialView` lets a real route deep-link straight to one module (e.g.
// /ceo/marketing-analytics). Without it the portal behaves exactly as before: the last
// view is restored from localStorage. Passing it wins over the remembered view, because an
// explicit URL is a stronger signal than where the user happened to be last time.
const CEOPortal = ({ initialView = null }) => {
  const { collapsed } = useSidebar();
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const [currentView, setCurrentView] = useState(() => {
    if (ceoMobileItems.some(({ key }) => key === initialView)) return initialView;
    if (ceoMobileItems.some(({ key }) => key === state?.view)) return state.view;
    try {
      const savedView = localStorage.getItem('ceo-portal-current-view');
      return ceoMobileItems.some(({ key }) => key === savedView) ? savedView : 'dashboard';
    } catch {
      return 'dashboard';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('ceo-portal-current-view', currentView);
    } catch {
      // Storage may be unavailable in private or restricted browser sessions.
    }
  }, [currentView]);

  const changeView = (view) => {
    if (view === 'projectOverview') {
      navigate('/ceo/project-overview');
    } else if (pathname.startsWith('/ceo/project-overview')) {
      navigate('/ceo/dashboard', { state: { view } });
    }
    setCurrentView(view);
  };

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return <CEODashboard onNavigate={changeView} />;
      case 'projectOverview':
        return <ProjectOverviewPage portalKey="ceo" portalName="CEO Portal" basePath="/ceo/project-overview" />;
      case 'revenueAnalytics':
        return <CEORevenueAnalytics />;
      case 'reports':
        return <CEOReports />;
      case 'employees':
        return <CEOEmployees />;
      case 'productInsights':
        return <CEOProductInsights />;
      case 'departmentStats':
        return <DepartmentStats />;
      case 'mediaAnalysis':
        return <CEOMediaAnalysis />;
      case 'marketingAnalytics':
        return <CEOMarketingAnalytics />;
      case 'salesQueryAnalytics':
        return <CEOSalesQueryAnalyticsPage />;
      case 'projectUpdates':
        return <CEOProjectUpdates />;
      case 'notifications':
        return <CEONotifications />;
      default:
        return <CEODashboard onNavigate={changeView} />;
    }
  };

  return (
    <NotificationProvider>
      <div className="portal-shell relative flex min-h-screen w-full font-display bg-background-light text-neutral-800 dark:bg-background-dark dark:text-neutral-100" data-role="ceo">
        <div className="flex h-full w-full">
          <MobilePortalNav
            title="CEO Portal"
            subtitle="Executive workspace"
            icon="business_center"
            items={ceoMobileItems.map((item) => ({
              ...item,
              active: currentView === item.key,
              onClick: () => changeView(item.key),
            }))}
          />
          <CEOSidebar currentView={currentView} onViewChange={changeView} />
          <div className={`portal-content flex-1 overflow-x-hidden pt-16 transition-[margin] duration-300 ease-out-expo md:pt-0 ${collapsed ? 'md:ml-16' : 'md:ml-64'}`}>
            <Suspense fallback={<div className="m-4 h-72 animate-pulse rounded-xl bg-neutral-200 dark:bg-neutral-800" />}>
              {renderContent()}
            </Suspense>
          </div>
        </div>
      </div>
    </NotificationProvider>
  );
};

export default CEOPortal;
