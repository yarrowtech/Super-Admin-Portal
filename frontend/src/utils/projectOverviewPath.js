const projectSlug = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/\p{M}/gu, '')
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, '-')
  .replace(/^-|-$/g, '');

const getProjectOverviewId = (project) => String(project._id || project.id || project.value || project.code || project.projectCode);

const nameSlug = (project) => projectSlug(project.name) || projectSlug(project.projectCode) || 'project';

export function getProjectOverviewPath(basePath, project, projects) {
  const name = nameSlug(project);
  const duplicate = projects.some((row) => row !== project && nameSlug(row) === name);
  const slug = duplicate ? `${name}--${getProjectOverviewId(project)}` : name;
  return `${basePath}/${encodeURIComponent(slug)}`;
}

export function findProjectByOverviewSlug(slug, projects) {
  const delimiter = slug.indexOf('--');
  const name = delimiter < 0 ? slug : slug.slice(0, delimiter);
  const id = delimiter < 0 ? '' : slug.slice(delimiter + 2);
  const matches = projects.filter((project) => nameSlug(project) === name);
  if (id) return matches.find((project) => getProjectOverviewId(project) === id);
  if (matches.length === 1) return matches[0];
  const managed = matches.filter((project) => project.managesItWorkspace);
  return managed.length === 1 ? managed[0] : undefined;
}
