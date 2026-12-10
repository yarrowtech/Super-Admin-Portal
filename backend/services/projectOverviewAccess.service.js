const mongoose = require('mongoose');
const { getAccessibleProjects, getUserProjectAssignments, isAssignmentActive } = require('../utils/projectAccess');
const Task = require('../models/common/Task');
const { resolveManagerScope, hasGlobalScope } = require('./managerScope.service');
const { ROLE_HIERARCHY } = require('../config/roles');

// Department heads and managers oversee their whole department, so an unassigned head is
// treated as unrestricted (see the comment on the branch below). An individual contributor
// is not: with no assignment records they see the projects they actually work on, not every
// project in the company. 50 is the head/manager floor in ROLE_HIERARCHY (HR and IT-HR sit
// at 50; IT/Finance/Law employees at 40, media sales/marketing at 45, freelancers at 5).
const OVERSIGHT_LEVEL = 50;
const hasOversight = (user = {}) => (ROLE_HIERARCHY[String(user.role || '').toLowerCase()] || 0) >= OVERSIGHT_LEVEL;

const managerTeamTaskFilter = (managerId, employeeIds) => ({
  $or: [{ assignedBy: managerId }, { assignedTo: { $in: employeeIds } }],
});

const managerOverviewTaskScope = async (user) => {
  if (hasGlobalScope(user)) return {};
  return (await resolveManagerScope(user)).tasks;
};

// A global project can have IT work even when its project owner is in another
// department. These associations apply to the read-only Manager overview.
const projectOverviewScope = async (user = {}, portal = null) => {
  if (portal === 'manager') {
    if (hasGlobalScope(user)) return {};
    const { managerId, employeeIds } = await resolveManagerScope(user);
    const projectIds = await Task.distinct('project', {
      project: { $ne: null },
      ...managerTeamTaskFilter(managerId, employeeIds),
    });
    return { $or: [
      { 'itWorkspace.owner': managerId, 'itWorkspace.archivedAt': null },
      { projectManager: managerId },
      { 'teamMembers.employee': { $in: [managerId, ...employeeIds] } },
      { _id: { $in: projectIds } },
    ] };
  }

  if (hasGlobalScope(user)) return {};
  const assignments = getUserProjectAssignments(user);

  // No explicit per-project assignment records at all (the common case for
  // department heads like Law/IT/HR/Finance, who aren't individually
  // assigned to projects) — treat as unrestricted, matching hasProjectAccess
  // elsewhere in the app (middlewares/project.middleware.js: "allowed.length
  // === 0 => full access"). Without this, every project lookup 404s with
  // "Project not found" for any such user, since the $or below would have no
  // clauses and fall back to a filter that matches nothing.
  //
  // That unrestricted fallback is for oversight roles only. An individual
  // contributor with no assignments previously fell through here and could list
  // every project in the company; they now fall through to the identity clauses
  // below, which match the projects they manage or are a team member of.
  if (assignments.length === 0 && hasOversight(user)) return {};

  const id = user._id || user.id;
  const clauses = mongoose.isObjectIdOrHexString(id)
    ? [{ projectManager: id }, { 'teamMembers.employee': id }] : [];
  if (['it', 'hr'].includes(portal) && mongoose.isObjectIdOrHexString(id)) {
    clauses.push({ 'itWorkspace.members': id, 'itWorkspace.archivedAt': null });
  }
  const activeAssignments = assignments.filter(isAssignmentActive);
  const assignedIds = activeAssignments.map(({ projectId }) => projectId).filter((id) => mongoose.isObjectIdOrHexString(id));
  const assignedCodes = activeAssignments
    .filter(({ projectId }) => !mongoose.isObjectIdOrHexString(projectId))
    .map(({ projectCode }) => projectCode?.toUpperCase()).filter(Boolean);
  if (assignedIds.length) clauses.push({ _id: { $in: assignedIds } });
  if (assignedCodes.length) clauses.push({ projectCode: { $in: assignedCodes } });

  const accessible = getAccessibleProjects(user).filter((project) => project.accessGranted);
  const names = accessible.flatMap((project) => [project.name, project.code, ...(project.aliases || [])]);
  if (names.length) clauses.push({ name: { $in: names } }, { projectCode: { $in: names } });
  return clauses.length ? { $or: clauses } : { _id: { $in: [] } };
};
module.exports = { projectOverviewScope, managerOverviewTaskScope };
