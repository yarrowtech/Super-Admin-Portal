const express = require('express');
const router = express.Router();
const salesController = require('../controllers/department/sales.controller');
const { authenticate, authorize, authorizePortalAccess } = require('../middlewares/auth.middleware');
const { uploadJpegImages } = require('../middlewares/upload.middleware');
const { ROLES } = require('../config/roles');
const rateLimit = require('express-rate-limit');

router.get('/forms/:key', salesController.resolveForm, salesController.listQuestions);
router.post('/forms/:key/visits', rateLimit({ windowMs: 60000, limit: 120 }),
  salesController.resolveForm, require('../services/salesFormReports').recordVisit);
router.post('/forms/:key', rateLimit({ windowMs: 60000, limit: 10 }),
  salesController.resolveForm, uploadJpegImages('images', 8), salesController.createQuery);

router.use(authenticate);
router.use(authorize(ROLES.MEDIA_SALES, ROLES.ADMIN));
router.use(authorizePortalAccess('media'));

router.get('/dashboard', salesController.getDashboard);
router.get('/form-report', salesController.formReport);
router.get('/forms', salesController.listFormLinks);
router.post('/forms', salesController.createFormLink);
router.put('/forms/:code', salesController.updateForm);
router.delete('/forms/:code', salesController.deleteFormLink);
router.post('/forms/:code/key', salesController.regenerateFormKey);
router.put('/forms/:code/owner', salesController.reassignFormOwner);
router.get('/queries', salesController.listQueries);
router.post('/queries', uploadJpegImages('images', 8), salesController.createQuery);
router.put('/queries/:id', salesController.updateQuery);
router.delete('/queries/:id', salesController.deleteQuery);

router.get('/questions', salesController.listQuestions);
router.put('/product-groups', salesController.updateProductGroups);
router.post('/questions', salesController.createQuestion);
router.put('/questions/:id', salesController.updateQuestion);
router.delete('/questions/:id', salesController.deleteQuestion);

module.exports = router;

