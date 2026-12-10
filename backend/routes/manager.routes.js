// backend/routes/dept/manager.routes.js
const express = require('express');
const router = express.Router();
const managerController = require('../controllers/manager/managerDashboard.controller');
const managerExportController = require('../controllers/manager/exportSystem.controller');
const { authenticate, authorize, authorizePortalAccess } = require('../middlewares/auth.middleware');
const { invalidateCacheAfterMutation } = require('../middlewares/cacheInvalidation.middleware');
const { ROLES } = require('../config/roles');
const hrController = require('../controllers/hr/hrDashboard.controller');
const { departmentScope, mountDepartmentModules } = require('../middlewares/departmentScope.middleware');

// All routes require authentication and manager-capable role
router.use(authenticate);
router.use(authorize(ROLES.IT_MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN));
router.use(authorizePortalAccess('manager'));
router.use(require('../middlewares/hrInput.middleware').hrInput);
router.use(require('../middlewares/managerScope.middleware'));
router.use(invalidateCacheAfterMutation('projects', ['employees', 'dashboard']));

const contextHandler = kind => async (req, res) => {
  try {
    const data = await require('../services/managerContext.service').context({ actor: req.user, kind, id: req.params.id });
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, error: error.statusCode ? error.message : 'Unable to load manager context' });
  }
};
router.get('/team/:id/context', contextHandler('employee'));
router.get('/projects/:id/context', contextHandler('project'));

// Manager specific routes
router.get('/dashboard', managerController.getDashboard);
router.get('/team', managerController.getTeam);
router.get('/project-teams', managerController.getProjectTeams);
router.post('/project-teams', managerController.createProjectTeam);
router.delete('/project-teams/:teamId/members/:memberId', managerController.removeProjectTeamMember);
const itWorkspaces = require('../controllers/manager/itWorkspace.controller');
const { uploadSingle } = require('../middlewares/upload.middleware');
router.get('/it-workspaces', itWorkspaces.list);
router.get('/it-workspaces/:id/profile', itWorkspaces.requireWorkspace, itWorkspaces.getProfile);
router.put('/it-workspaces/:id/profile', itWorkspaces.requireWorkspace, itWorkspaces.saveProfile);
router.post('/it-workspaces/:id/milestones', itWorkspaces.requireWorkspace, itWorkspaces.saveMilestone);
router.put('/it-workspaces/:id/milestones/:milestoneId', itWorkspaces.requireWorkspace, itWorkspaces.saveMilestone);
router.post('/it-workspaces/:id/files/:kind', itWorkspaces.requireWorkspace, uploadSingle('file'), itWorkspaces.uploadFile);
router.get('/it-workspaces/:id/files/:kind', itWorkspaces.requireWorkspace, itWorkspaces.downloadFile);
router.post('/it-workspaces/:id', itWorkspaces.save(true));
router.put('/it-workspaces/:id', itWorkspaces.save(false));
router.delete('/it-workspaces/:id', itWorkspaces.archive);
router.get('/projects', managerController.getProjects);
router.post('/projects', managerController.createProject);
router.put('/projects/:id', managerController.updateProject);
router.put('/projects/:id/status', managerController.updateProjectStatus);
router.delete('/projects/:id', managerController.deleteProject);
router.get('/tasks', managerController.getTasks);
router.post('/tasks/export', managerExportController.exportTasksCsv);
router.get('/tasks/export-history', managerExportController.getTaskExportHistory);
router.post('/tasks', managerController.createTask);
router.get('/tasks/:id', managerController.getTaskById);
router.put('/tasks/:id', managerController.updateTask);
router.put('/tasks/:id/reassign', managerController.reassignTask);
router.put('/tasks/:id/close', managerController.closeTask);
router.post('/tasks/:id/comment', managerController.addTaskComment);

// Employee work management routes
router.get('/completed-tasks', managerController.getCompletedTasks);
router.get('/employee-work', managerController.getEmployeeWork);
router.get('/employee-work/stats', managerController.getEmployeeWorkStats);
router.put('/employee-work/:workId/approve', managerController.approveWork);
router.put('/employee-work/:workId/reject', managerController.rejectWork);

// Leave Management
router.get('/leave', managerController.getLeaveRequests);
router.put('/leave/:id/approve', managerController.approveLeave);
router.put('/leave/:id/reject', managerController.rejectLeave);

// Work Reports
router.get('/work-reports', managerController.getWorkReports);

// Notification routes
router.get('/notifications', managerController.getNotifications);
router.put('/notifications/:id/read', managerController.markNotificationRead);
router.put('/notifications/mark-all-read', managerController.markAllNotificationsRead);

// Attendance for the manager's managed team, over the shared HR models. Tasks
// stay on the manager's own /tasks endpoints above. Recruitment/job-posting is
// HR-only, so the shared jobs module is not mounted here.
const teamScope = departmentScope({
  label: 'Operations',
  resolveUserIds: async (req) => req.managerScope?.employeeIds || [],
});
mountDepartmentModules(router, teamScope, hrController, { tasks: false, jobs: false });

module.exports = router;
