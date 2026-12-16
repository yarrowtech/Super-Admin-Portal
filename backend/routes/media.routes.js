const express = require('express');
const mediaModuleRoutes = require('../modules/media/media.routes');
const hrController = require('../controllers/hr/hrDashboard.controller');
const { authenticate, authorize, authorizePortalAccess } = require('../middlewares/auth.middleware');
const { departmentScope, mountDepartmentModules } = require('../middlewares/departmentScope.middleware');
const mountDepartmentCollab = require('../utils/mountDepartmentCollab');
const { ROLES } = require('../config/roles');

const router = express.Router();

const createWorkforceRouter = (department, label, headRole, employeeRole) => {
  const modules = express.Router();
  const teamRoles = [headRole, employeeRole];
  const managers = [headRole, ROLES.ADMIN, ROLES.SUPER_ADMIN];
  const scope = departmentScope({
    roles: teamRoles,
    label,
    selfOnlyRoles: [employeeRole],
    headRoles: [headRole],
    portalKey: department === 'sales' ? 'media' : null,
    sourcePortal: department,
    legacyJobLabels: department === 'sales' ? ['Media'] : [],
  });
  modules.use(authorize(...teamRoles, ROLES.ADMIN, ROLES.SUPER_ADMIN));
  const manage = authorize(...managers);
  mountDepartmentModules(modules, scope, hrController, { manage, taskManage: manage, taskManageRoles: managers });
  mountDepartmentCollab(modules, department, authorize(...teamRoles));
  return modules;
};

const salesModules = createWorkforceRouter('sales', 'Sales', ROLES.MEDIA_HEAD, ROLES.MEDIA_SALES);
const marketingModules = createWorkforceRouter('marketing', 'Marketing', ROLES.MARKETING_HEAD, ROLES.MEDIA_MARKETING);
const authenticateModules = [authenticate, authorizePortalAccess('media')];
router.use('/modules/sales', ...authenticateModules, salesModules);
router.use('/modules/marketing', ...authenticateModules, marketingModules);
router.use('/modules', ...authenticateModules, (req, res, next) => {
  const marketing = [ROLES.MARKETING_HEAD, ROLES.MEDIA_MARKETING].includes(req.user.role);
  return (marketing ? marketingModules : salesModules)(req, res, next);
});
router.use(mediaModuleRoutes);

module.exports = router;
