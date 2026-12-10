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
    Project.find({ archivedAt: null, 'itWorkspace.owner': { $exists: false } }).select('name projectCode').sort('name').lean(),
    Project.find({ ...scope, archivedAt: null, 'itWorkspace.archivedAt': null })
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
    ? { _id: id, archivedAt: null, 'itWorkspace.owner': { $exists: false } }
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


const profileLimits = {
  brandName: 160,
  companyName: 200,
  companyDetails: 3000,
  githubUrl: 2000,
  hostedUrl: 2000,
  hostingDetails: 2000,
  workStatus: 30,
  workNotes: 3000,
};
const workStatuses = ['', 'planning', 'in-progress', 'on-hold', 'completed', 'cancelled'];
const milestoneStatuses = ['pending', 'in-progress', 'completed', 'delayed'];
const fileKinds = new Set(['logo', 'architecture', 'srs', 'brs', 'frs']);
const logoSignatures = {
  'image/png': (file) => file.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  'image/jpeg': (file) => file.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')),
  'image/webp': (file) => file.toString('ascii', 0, 4) === 'RIFF' && file.toString('ascii', 8, 12) === 'WEBP',
};
const workspaceFiles = () => Project.db.collection('itWorkspaceFiles');
const fileId = (req) => `${req.params.id.toLowerCase()}/${req.params.kind}`;
const unavailable = (res) => res.status(404).json({ success: false, error: 'This IT workspace is unavailable.' });

exports.requireWorkspace = async (req, res, next) => {
  try {
    const { id, kind } = req.params;
    if (!mongoose.isObjectIdOrHexString(id) || (kind && !fileKinds.has(kind))) return unavailable(res);
    const filter = {
      _id: id,
      archivedAt: null,
      'itWorkspace.archivedAt': null,
      'itWorkspace.owner': { $exists: true },
      ...ownerScope(req.user),
    };
    const project = await Project.findOne(filter).select('itWorkspace.profile milestones').lean();
    if (!project) return unavailable(res);
    req.itWorkspaceFilter = filter;
    req.itWorkspaceProject = project;
    next();
  } catch (error) {
    next(error);
  }
};

exports.getProfile = respond(async (req, res) => {
  const project = req.itWorkspaceProject;
  const files = await workspaceFiles().find(
    { project: project._id },
    { projection: { _id: 0, kind: 1, name: 1, updatedAt: 1 } },
  ).toArray();
  res.json({ success: true, data: { profile: project.itWorkspace.profile || {}, milestones: project.milestones, files } });
});

const isWebUrl = (value) => {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

exports.saveProfile = respond(async (req, res) => {
  const fields = {};
  for (const [name, maxLength] of Object.entries(profileLimits)) {
    const input = req.body?.[name];
    if (input === undefined) continue;
    if (typeof input !== 'string' || input.length > maxLength) {
      return res.status(400).json({ success: false, error: 'A workspace detail is invalid or too long.' });
    }
    const value = input.trim();
    if ((name.endsWith('Url') && value && !isWebUrl(value)) || (name === 'workStatus' && !workStatuses.includes(value))) {
      return res.status(400).json({ success: false, error: 'Enter valid web links and a valid work status.' });
    }
    fields[`itWorkspace.profile.${name}`] = value;
  }
  if (!Object.keys(fields).length) {
    return res.status(400).json({ success: false, error: 'Enter workspace details to save.' });
  }
  const project = await Project.findOneAndUpdate(req.itWorkspaceFilter, { $set: fields }, { new: true, runValidators: true })
    .select('itWorkspace.profile').lean();
  if (!project) return unavailable(res);
  res.json({ success: true, data: project.itWorkspace.profile });
});

exports.saveMilestone = respond(async (req, res) => {
  const { milestoneId } = req.params;
  const { title, description = '', deadline = '', status } = req.body || {};
  const date = deadline && typeof deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? new Date(deadline) : null;
  if ((milestoneId && !mongoose.isObjectIdOrHexString(milestoneId)) ||
      typeof title !== 'string' || !title.trim() || title.length > 200 ||
      typeof description !== 'string' || description.length > 2000 ||
      (deadline !== '' && (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== deadline)) ||
      !milestoneStatuses.includes(status)) {
    return res.status(400).json({ success: false, error: 'Enter a valid milestone title, deadline, and status.' });
  }
  const milestone = { title: title.trim(), description: description.trim(), deadline: date, status };
  const filter = { ...req.itWorkspaceFilter };
  let update = { $push: { milestones: { ...milestone, completedDate: status === 'completed' ? new Date() : null } } };
  if (milestoneId) {
    const previous = req.itWorkspaceProject.milestones.find((item) => String(item._id) === milestoneId);
    if (!previous) return res.status(404).json({ success: false, error: 'Milestone not found.' });
    filter['milestones._id'] = milestoneId;
    milestone.completedDate = status === 'completed' ? previous.completedDate || new Date() : null;
    update = { $set: Object.fromEntries(Object.entries(milestone).map(([name, value]) => [`milestones.$.${name}`, value])) };
  }
  const project = await Project.findOneAndUpdate(filter, update, { new: true, runValidators: true }).select('milestones').lean();
  if (!project) return unavailable(res);
  res.json({ success: true, data: project.milestones });
});

exports.uploadFile = respond(async (req, res) => {
  const { kind } = req.params;
  const file = req.file;
  if (!file?.size || file.size > 10 * 1024 * 1024 || (kind === 'logo' && !logoSignatures[file.mimetype]?.(file.buffer))) {
    return res.status(400).json({ success: false, error: 'Choose a file up to 10 MB. Logos must be PNG, JPEG, or WebP.' });
  }
  const name = file.originalname.replace(/[\\/\u0000-\u001f\u007f]/g, '_').slice(-180);
  const updatedAt = new Date();
  await workspaceFiles().updateOne(
    { _id: fileId(req) },
    { $set: { project: req.itWorkspaceProject._id, kind, name, updatedAt, mime: file.mimetype, content: file.buffer } },
    { upsert: true },
  );
  res.json({ success: true, data: { kind, name, updatedAt } });
});

exports.downloadFile = respond(async (req, res) => {
  const file = await workspaceFiles().findOne({ _id: fileId(req) });
  if (!file) return res.status(404).json({ success: false, error: 'File not found.' });
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  if (file.kind === 'logo') res.type(file.mime);
  else res.attachment(file.name).type('application/octet-stream');
  res.send(file.content.value(true));
});
