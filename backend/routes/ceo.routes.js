// backend/routes/dept/ceo.routes.js
const express = require('express');
const router = express.Router();
const ceoController = require('../controllers/ceo/ceoDashboard.controller');
const departmentStatsController = require('../controllers/ceo/departmentStats.controller');
const ceoChatController = require('../controllers/ceo/ceoChat.controller');
const ceoSalesAnalyticsController = require('../controllers/ceo/ceoSalesAnalytics.controller');
const marketingAnalyticsController = require('../controllers/ceo/marketingAnalytics.controller');
const marketingImportController = require('../controllers/ceo/marketingImport.controller');
const { getCrmMap } = require('../services/ceoCrmMap.service');
const { uploadSpreadsheet } = require('../middlewares/upload.middleware');
const { authenticate, authorize, authorizePortalAccess } = require('../middlewares/auth.middleware');
const { cacheGetResponses, invalidateCacheAfterMutation } = require('../middlewares/cacheInvalidation.middleware');
const { marketingMapScope } = require('../middlewares/marketingMapScope.middleware');
const { ROLES } = require('../config/roles');

// CEO and Admin have access to executive analytics.
router.use(authenticate);
router.use(authorize(ROLES.CEO, ROLES.ADMIN));
router.use(authorizePortalAccess('ceo'));
router.use(cacheGetResponses('ceo', { tags: ['dashboard', 'analytics'], skip: (req) => req.path.startsWith('/marketing-analytics/import') || req.path.startsWith('/marketing-analytics/map') }));
router.use(invalidateCacheAfterMutation('ceo'));

// CEO specific routes
router.get('/dashboard', ceoController.getDashboard);
router.get('/overview', ceoController.getOverviewAnalytics);
router.get('/analytics', ceoController.getExecutiveAnalytics);
router.get('/revenue', ceoController.getRevenueAnalytics);
router.get('/products', ceoController.getProductAnalytics);
router.get('/employees-analytics', ceoController.getEmployeeAnalytics);
router.get('/departments-analytics', ceoController.getDepartmentAnalytics);
router.get('/projects-analytics', ceoController.getProjectAnalytics);
router.get('/notifications-analytics', ceoController.getNotificationAnalytics);
router.get('/sales-query-analytics', ceoSalesAnalyticsController.getSalesQueryAnalytics);

// ── Marketing Analytics ─────────────────────────────────────────────────────
// Reads from the external marketing platform through our own integration layer, so the
// platform's credentials stay server-side and the browser only ever sees aggregates.
// `status` is listed before the parameterised contact route so it is not swallowed by it.
router.get('/marketing-analytics', marketingAnalyticsController.getMarketingAnalytics);
router.get('/marketing-analytics/status', marketingAnalyticsController.getMarketingStatus);
router.get('/marketing-analytics/projects', marketingAnalyticsController.getMarketingProjects);
router.get('/marketing-analytics/contacts', marketingAnalyticsController.getMarketingContacts);
router.get('/marketing-analytics/contacts/:contactId', marketingAnalyticsController.getMarketingContact);

// ── Marketing data import (CSV / XLSX / XLS) ────────────────────────────────
// Analyse is non-destructive: it parses, detects columns, validates and resolves
// locations so the user can review before anything is written. Commit persists into the
// selected project. Imported map points are aggregated counts only — no contact details.
router.post('/marketing-analytics/import/analyze', authorize(ROLES.ADMIN), uploadSpreadsheet('file'), marketingImportController.analyzeMarketingImport);
router.post('/marketing-analytics/import', authorize(ROLES.ADMIN), uploadSpreadsheet('file'), marketingImportController.commitMarketingImport);
// This map is an EEC-B2B workspace; general marketing APIs retain their own project views.
router.get('/marketing-analytics/map/crm', async (req, res) => {
  try {
    const data = await getCrmMap(req.query);
    res.set('Cache-Control', 'private, no-store').json({ success: true, data });
  } catch (err) {
    const status = err.statusCode || 500;
    res.status(status).json({ success: false, message: status === 500 ? 'Unable to load CRM map records.' : err.message });
  }
});
router.use('/marketing-analytics/map', marketingMapScope);
router.get('/marketing-analytics/map/projects', (req, res) => res.json({ success: true, data: [req.marketingMapProject] }));
router.get('/marketing-analytics/map/analytics', marketingAnalyticsController.getMarketingAnalytics);
router.get('/marketing-analytics/map/points', marketingImportController.getImportedMarketingPoints);
router.get('/marketing-analytics/map/journey', marketingImportController.getMarketingJourneyConfig);
router.get('/marketing-analytics/map/records', marketingImportController.getImportedLocationRecords);
router.get('/marketing-analytics/map/search', marketingImportController.searchImportedRecords);
router.get('/marketing-analytics/map/unmapped', marketingImportController.getUnmappedImportedRecords);
router.get('/marketing-analytics/map/records/:recordId', marketingImportController.getImportedRecord);
router.patch('/marketing-analytics/map/records/:recordId/marketing-status', authorize(ROLES.ADMIN), marketingImportController.updateMarketingStatus);
router.get('/marketing-analytics/import/journey', marketingImportController.getMarketingJourneyConfig);
router.patch('/marketing-analytics/import/records/:recordId/marketing-status', authorize(ROLES.ADMIN), marketingImportController.updateMarketingStatus);
router.get('/marketing-analytics/import/points', marketingImportController.getImportedMarketingPoints);
// Detail views: the records behind a marker, and the records no marker could show. Both are
// authorised, paginated and scoped to the caller's projects — the map itself gets counts only.
router.get('/marketing-analytics/import/records', marketingImportController.getImportedLocationRecords);
router.get('/marketing-analytics/import/search', marketingImportController.searchImportedRecords);
router.get('/marketing-analytics/import/records/:recordId', marketingImportController.getImportedRecord);
router.get('/marketing-analytics/import/unmapped', marketingImportController.getUnmappedImportedRecords);
// Alias analytics endpoints for standardized API contract
router.get('/employees', ceoController.getEmployeeAnalytics);
router.get('/departments', ceoController.getDepartmentAnalytics);
router.get('/projects', ceoController.getProjectAnalytics);
router.get('/notifications-graph', ceoController.getNotificationAnalytics);
router.get('/reports', ceoController.getReports);
router.get('/employees/list', authorize(ROLES.ADMIN), ceoController.getAllEmployees);
router.get('/departments/list', departmentStatsController.getDepartmentStats);
router.post('/alert', authorize(ROLES.ADMIN), ceoController.createAlert);
router.get('/notifications', ceoController.getNotifications);
router.put('/notifications/:id/read', authorize(ROLES.ADMIN), ceoController.markNotificationRead);
router.put('/notifications/mark-all-read', authorize(ROLES.ADMIN), ceoController.markAllNotificationsRead);

// CEO Chat routes
router.get('/chat/threads', authorize(ROLES.ADMIN), ceoChatController.getThreads);
router.get('/chat/threads/:threadId/messages', authorize(ROLES.ADMIN), ceoChatController.getMessages);
router.post('/chat/threads/:threadId/messages', authorize(ROLES.ADMIN), ceoChatController.postMessage);
router.post('/chat/threads', authorize(ROLES.ADMIN), ceoChatController.createThread);
router.post('/chat/groups', authorize(ROLES.ADMIN), ceoChatController.createGroupThread);

module.exports = router;
