import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { departmentApi } from '../../../services/departments';
import { QK } from '../../../utils/queryKeys';
import { findCanonicalProject } from '../../../config/projectNames';
import PortalHeader from '../../common/PortalHeader';
import MediaProjectList from '../MediaProjectList';

const arr = (value) => (Array.isArray(value) ? value : []);

// Mirrors MediaWorkspace's buildProjectOptions so the Head portal's card grid
// renders identically to the Marketing portal's Projects tab.
const buildProjectOptions = (projectItems = []) =>
  projectItems
    .map((project) => {
      const value = String(project?._id || project?.id || '').trim();
      if (!value) return null;

      const canonicalProject = findCanonicalProject(project);
      const code = project?.projectCode || project?.code || canonicalProject?.code || '';
      const name = project?.name || project?.projectCode || canonicalProject?.name || 'Untitled project';
      const description = project?.description || canonicalProject?.description || 'Project workspace';

      return {
        code,
        name,
        description,
        status: String(project?.status || 'active').trim() || 'active',
        label: name,
        value,
        team: arr(project?.team),
        // This is a management/oversight view, not a creative-brand context — every
        // card uses the portal's own teal accent instead of MediaProjectList's
        // decorative per-index rainbow palette, which has no semantic meaning here.
        themeColor: '#0f766e',
      };
    })
    .filter(Boolean);

const MediaHeadProjectList = ({ basePath = '/sales/head' }) => {
  const { token } = useAuth();
  const navigate = useNavigate();

  const projectQuery = { limit: 100, catalogVersion: 'global-projects-v2' };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QK.mediaHead.projects(projectQuery),
    queryFn: async () => {
      const response = await departmentApi.getMediaHeadProjects(token, { ...projectQuery, page: 1 }, { cache: false });
      const items = [...arr(response?.data?.items)];
      for (let page = 2; page <= (response?.data?.pagination?.totalPages || 1); page++) {
        const next = await departmentApi.getMediaHeadProjects(token, { ...projectQuery, page }, { cache: false });
        items.push(...arr(next?.data?.items));
      }
      return { ...response, data: { ...response.data, items } };
    },
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const projectOptions = useMemo(() => buildProjectOptions(arr(data?.data?.items)), [data]);

  return (
    <main className="portal-page h-[calc(100vh-4rem)]">
      <div className="portal-page-inner portal-page-inner--media">
        <PortalHeader title="Projects" subtitle="Click a project to open its full media & marketing plan" icon="folder_copy" />

        {isError ? <div role="alert" className="rounded-xl border border-rose-200 p-4 text-rose-700"><p>{error?.message || 'Unable to load projects.'}</p><button type="button" className="mt-2 font-semibold underline" onClick={() => refetch()}>Retry</button></div> : isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-[1.75rem] bg-neutral-100 dark:bg-neutral-800" />
            ))}
          </div>
        ) : (
          <MediaProjectList
            projects={projectOptions}
            onSelect={(project) => navigate(`${basePath}/projects/${project.value}`)}
          />
        )}
      </div>
    </main>
  );
};

export default MediaHeadProjectList;
