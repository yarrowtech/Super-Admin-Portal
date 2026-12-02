const mongoose = require('mongoose');
const { ROLES } = require('../../config/roles');
const Project = require('../../models/common/Project');
const User = require('../../models/auth/User');
const { hasGlobalScope } = require('../../services/managerScope.service');

const memberRoles = [ROLES.IT_MANAGER, ROLES.IT_ADMIN, ROLES.IT_HR, ROLES.IT_EMPLOYEE];
const eligibleMembers = { role: { $in: memberRoles }, isActive: true };
const ownerScope = (actor) => hasGlobalScope(actor) ? {} : { 'itWorkspace.owner': actor._id };
const respond = (handler) => async (req, res, next) => {
  try {
    await handler(req, res);
  } catch (error) {
    next(error);
  }
};

exports.list = respond(async (req, res) => {
  const scope = hasGlobalScope(req.user) ? { 'itWorkspace.owner': { $exists: true } } : ownerScope(req.user);
  const [availableProjects, workspaces, members] = await Promise.all([
    Project.find({ 'itWorkspace.owner': { $exists: false } }).select('name projectCode').sort('name').lean(),
    Project.find({ ...scope, 'itWorkspace.archivedAt': null })
      .select('name projectCode itWorkspace').sort('name').lean(),
    User.find(eligibleMembers).select('firstName lastName role').sort('firstName lastName').lean(),
  ]);
  res.json({ success: true, data: { availableProjects, workspaces, members } });
});

exports.save = (creating) => respond(async (req, res) => {
  const { id } = req.params;
  const { description = '', memberIds = [] } = req.body || {};
  if (!mongoose.isObjectIdOrHexString(id) || typeof description !== 'string' || description.length > 2000 ||
      !Array.isArray(memberIds) || memberIds.length > 200 || memberIds.some((member) => !mongoose.isObjectIdOrHexString(member))) {
    return res.status(400).json({ success: false, error: 'Invalid project, description, or team members.' });
  }
  const members = [...new Set(memberIds.map(String))];
  if (await User.countDocuments({ ...eligibleMembers, _id: { $in: members } }) !== members.length) {
    return res.status(400).json({ success: false, error: 'Select active IT team members.' });
  }
  const filter = creating
    ? { _id: id, 'itWorkspace.owner': { $exists: false } }
    : { _id: id, ...ownerScope(req.user), 'itWorkspace.archivedAt': null };
  const fields = { 'itWorkspace.description': description.trim(), 'itWorkspace.members': members };
  if (creating) fields['itWorkspace.owner'] = req.user._id;
  const project = await Project.findOneAndUpdate(filter, { $set: fields }, { new: true, runValidators: true })
    .select('name projectCode itWorkspace');
  if (!project) return res.status(creating ? 409 : 404).json({ success: false, error: 'This IT workspace is unavailable.' });
  res.status(creating ? 201 : 200).json({ success: true, data: project });
});

exports.archive = respond(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ success: false, error: 'Invalid project.' });
  const filter = { _id: id, ...ownerScope(req.user), 'itWorkspace.archivedAt': null };
  if (hasGlobalScope(req.user)) filter['itWorkspace.owner'] = { $exists: true };
  const project = await Project.findOneAndUpdate(filter, { $set: { 'itWorkspace.archivedAt': new Date() } });
  if (!project) return res.status(404).json({ success: false, error: 'This IT workspace is unavailable.' });
  res.json({ success: true });
});
