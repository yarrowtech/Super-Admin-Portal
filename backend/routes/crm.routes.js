/**
 * Central CRM routes — Media & Marketing departments only.
 * Mounted at /api/v1/crm in app.js
 */
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

const CRMClient = require('../models/crm/CRMClient');
const CRMContact = require('../models/crm/CRMContact');
const CRMStatus = require('../models/crm/CRMStatus');
const CRMFollowUp = require('../models/crm/CRMFollowUp');
const CRMCommunication = require('../models/crm/CRMCommunication');
const CRMEmailTemplate = require('../models/crm/CRMEmailTemplate');
const CRMVendor = require('../models/crm/CRMVendor');
const CRMInfluencer = require('../models/crm/CRMInfluencer');
const CRMInfluencerPost = require('../models/crm/CRMInfluencerPost');
const { uploadSpreadsheet } = require('../middlewares/upload.middleware');
const crmImport = require('../services/crmImport.service');
const crmInfluencerImport = require('../services/crmInfluencerImport.service');
const crmExport = require('../services/crmExport.service');
const crmBulk = require('../services/crmBulk.service');

const CRM_ROLES = ['admin', 'super_admin', 'superadmin', 'media_head', 'marketing_head', 'media_marketing', 'media_sales'];

const requireCRM = authorize(...CRM_ROLES);
const requireAdmin = authorize('admin', 'super_admin', 'superadmin');

/**
 * Department filter for records whose `department` enum includes a shared value.
 * A record marked 'both' (or 'shared') belongs to Media *and* Marketing, so it
 * must surface under either single-department filter — not only under 'all'.
 */
const deptFilterFor = (department, sharedValue = 'both') =>
  department && department !== 'all'
    ? { department: { $in: [department, sharedValue] } }
    : {};

/**
 * Project scoping.
 *
 * Clients, influencers and vendors carry a direct `project` link.
 * Follow-ups, communications and contacts are scoped through their clients.
 *
 * Returns:
 *   null                      — no project filter requested, query unchanged
 *   { client: { $in: [...] }} — the records belonging to that project's clients
 *
 * An empty id list is deliberately kept (`$in: []`) rather than dropped: a
 * project with no clients must show zero rows, not every row.
 */
const projectMatch = (projectId) => {
  if (!projectId || projectId === 'all') return null;
  if (projectId === 'unassigned') return { project: null };
  if (mongoose.isValidObjectId(projectId)) return { project: new mongoose.Types.ObjectId(projectId) };
  return null;
};

/**
 * Resolve a project *code* ("EFNBMMS") to a client filter. Returns null when no
 * code is given or no project carries it, so the caller falls through to an
 * unscoped query rather than silently matching every client.
 */
const projectMatchByCode = async (code) => {
  if (!code || typeof code !== 'string') return null;
  const project = await mongoose.model('Project')
    .findOne({ projectCode: code.trim().toUpperCase() }).select('_id').lean();
  // An unknown code must return nothing, not every client.
  return { project: project ? project._id : new mongoose.Types.ObjectId() };
};

/** Client ids inside a project, for the collections that only reference a client. */
const clientScopeFor = async (projectId) => {
  const match = projectMatch(projectId);
  if (!match) return null;
  const ids = await CRMClient.find(match).select('_id').lean();
  return { client: { $in: ids.map(c => c._id) } };
};

/**
 * Recompute a client's nextFollowUpAt from its earliest pending follow-up.
 * Derived rather than hand-maintained, so completing or deleting a task can
 * never leave a stale (and wrongly "overdue") date on the client row.
 */
const syncNextFollowUp = async (clientId) => {
  try {
    const next = await CRMFollowUp.findOne({ client: clientId, status: 'pending' })
      .sort({ dueDate: 1 })
      .select('dueDate')
      .lean();
    await CRMClient.findByIdAndUpdate(clientId, { nextFollowUpAt: next?.dueDate || null });
  } catch {
    /* non-fatal: the follow-up itself already saved */
  }
};

router.use(authenticate);

// ── Assignable users ─────────────────────────────────────────────────────────
// Powers the "Owner" / "Assigned to" pickers. Without this every follow-up and
// client was unowned, because the UI had no way to resolve a User id.
router.get('/users', requireCRM, async (req, res) => {
  try {
    const User = mongoose.model('User');
    const users = await User.find({ isActive: { $ne: false } })
      .select('firstName lastName email role')
      .sort({ firstName: 1 })
      .limit(500)
      .lean();
    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Dashboard ────────────────────────────────────────────────────────────────
router.get('/dashboard', requireCRM, async (req, res) => {
  try {
    const deptFilter = deptFilterFor(req.query.department);
    // The dashboard is the one place every project-wise number is read from, so
    // the scope is resolved once here and applied to all seven counts.
    const projFilter   = projectMatch(req.query.projectId) || {};
    const clientScope  = (await clientScopeFor(req.query.projectId)) || {};

    const [
      totalMedia,
      totalMarketing,
      totalBoth,
      activeClients,
      pendingFollowUps,
      overdueFollowUps,
      recentCommunications,
    ] = await Promise.all([
      CRMClient.countDocuments({ ...projFilter, department: { $in: ['media', 'both'] }, isActive: true }),
      CRMClient.countDocuments({ ...projFilter, department: { $in: ['marketing', 'both'] }, isActive: true }),
      CRMClient.countDocuments({ ...projFilter, department: 'both', isActive: true }),
      CRMClient.countDocuments({ ...deptFilter, ...projFilter, isActive: true }),
      CRMFollowUp.countDocuments({ ...deptFilter, ...clientScope, status: 'pending' }),
      // Overdue is derived, not stored: nothing writes status 'overdue', so counting
      // that literal always returned 0. Match how /followups?overdue=true computes it.
      CRMFollowUp.countDocuments({ ...deptFilter, ...clientScope, status: 'pending', dueDate: { $lt: new Date() } }),
      // Count by when the interaction HAPPENED, not when the row was typed. A call
      // logged today for last Tuesday belongs to last Tuesday; filtering on createdAt
      // made backdated entries invisible here while still listing them in the timeline
      // below, so the KPI and the list disagreed about the same records.
      CRMCommunication.countDocuments({
        ...deptFilter,
        ...clientScope,
        $expr: {
          $gte: [{ $ifNull: ['$occurredAt', '$createdAt'] }, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)],
        },
      }),
    ]);

    const statusBreakdown = await CRMClient.aggregate([
      { $match: { ...deptFilter, ...projFilter, isActive: true } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    res.json({
      success: true,
      data: {
        totalMedia,
        totalMarketing,
        totalBoth,
        activeClients,
        pendingFollowUps,
        overdueFollowUps,
        recentCommunications,
        statusBreakdown,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Projects ──────────────────────────────────────────────────────────────────
/**
 * Projects and active CRM record counts for the project picker.
 */
router.get('/projects/options', requireCRM, async (req, res) => {
  try {
    const Project = mongoose.model('Project');
    const projects = await Project.find({ isActive: { $ne: false } })
      .select('name projectCode status themeColor')
      .sort({ name: 1 })
      .limit(500)
      .lean();

    const countByProject = async Model => {
      const counts = await Model.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$project', count: { $sum: 1 } } },
      ]);
      return Object.fromEntries(counts.map(({ _id, count }) => [String(_id), count]));
    };
    const [clients, influencers, vendors] = await Promise.all(
      [CRMClient, CRMInfluencer, CRMVendor].map(countByProject),
    );

    res.json({
      success: true,
      data: projects.map(p => ({
        ...p,
        clientCount: clients[String(p._id)] || 0,
        influencerCount: influencers[String(p._id)] || 0,
        vendorCount: vendors[String(p._id)] || 0,
      })),
      totals: Object.fromEntries(Object.entries({ clients, influencers, vendors }).map(
        ([key, counts]) => [key, Object.values(counts).reduce((sum, count) => sum + count, 0)],
      )),
      unassignedClients: clients.null || 0,
      unassignedInfluencers: influencers.null || 0,
      unassignedVendors: vendors.null || 0,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Clients ───────────────────────────────────────────────────────────────────
/**
 * Client list filter, shared by the paginated list and the export so the file a
 * user downloads always matches the rows they were looking at.
 *
 * `category` accepts the enum values plus 'unclassified', which selects the
 * imported records that predate the field. Without that option those rows would
 * be invisible under every category choice and look deleted.
 *
 * `city` matches the tail of the free-text address, where the imports put the
 * city. It is anchored and escaped: the value comes from the query string, and
 * an unescaped term is at best a broken query and at worst a denial of service
 * on a collection this size.
 */
const clientListFilter = (query = {}) => {
  const { department, status, priority, search, projectId, importBatch, category, city, owner } = query;
  const filter = { isActive: true, ...deptFilterFor(department) };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  // 'unassigned' selects the pre-project records, which a bare id cannot express.
  if (projectId === 'unassigned') filter.project = null;
  else if (projectId && mongoose.isValidObjectId(projectId)) filter.project = projectId;
  if (importBatch) filter.importBatch = importBatch;

  if (category === 'unclassified') filter.category = { $in: [null, ''] };
  else if (['restaurant', 'vendor', 'other'].includes(category)) filter.category = category;

  if (owner === 'unassigned') filter.owner = { $in: [null, undefined] };
  else if (owner && mongoose.isValidObjectId(owner)) filter.owner = owner;

  const cityTerm = String(city || '').trim().slice(0, 80);
  if (cityTerm) {
    filter.address = new RegExp(cityTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  if (search) filter.$or = [
    { name: { $regex: search, $options: 'i' } },
    { contactPerson: { $regex: search, $options: 'i' } },
    { email: { $regex: search, $options: 'i' } },
    { clientId: { $regex: search, $options: 'i' } },
  ];
  return filter;
};

router.get('/clients', requireCRM, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const filter = clientListFilter(req.query);

    const skip = (Number(page) - 1) * Number(limit);
    const [clients, total] = await Promise.all([
      CRMClient.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(Number(limit)).populate('owner', 'firstName lastName email').lean(),
      CRMClient.countDocuments(filter),
    ]);

    res.json({ success: true, data: clients, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Options for the client filter bar, scoped to the current project/department.
 *
 * Driven off the data rather than a hardcoded list so the dropdowns only ever
 * offer values that will actually return rows — an empty result from a filter
 * the UI itself suggested reads as a bug.
 *
 * Cities come from the tail of the free-text address the imports wrote
 * ("…, Kolkata - 700016" → "Kolkata"), since there is no city column.
 */
router.get('/clients/filters', requireCRM, async (req, res) => {
  try {
    const scope = {
      isActive: true,
      ...deptFilterFor(req.query.department),
      ...(projectMatch(req.query.projectId) || {}),
    };

    const [categories, owners, addresses] = await Promise.all([
      CRMClient.aggregate([
        { $match: scope },
        { $group: { _id: { $ifNull: ['$category', 'unclassified'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      CRMClient.aggregate([
        { $match: { ...scope, owner: { $ne: null } } },
        { $group: { _id: '$owner', count: { $sum: 1 } } },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $sort: { count: -1 } },
        { $limit: 200 },
      ]),
      // Grouped rather than distinct(): distinct collapses identical addresses,
      // which would make each city's count the number of distinct addresses in
      // it instead of the number of clients the filter will actually return.
      CRMClient.aggregate([
        { $match: { ...scope, address: { $nin: [null, ''] } } },
        { $group: { _id: '$address', count: { $sum: 1 } } },
      ]),
    ]);

    // "1/1, Park St, Park Street area, Kolkata - 700016" → "Kolkata".
    // The city is the last comma-separated part once the PIN is stripped; a
    // single-part address ("Pune") is already the city.
    const cityCounts = new Map();
    for (const { _id: raw, count } of addresses) {
      const parts = String(raw).split(',').map(s => s.trim()).filter(Boolean);
      const tail = (parts[parts.length - 1] || '').replace(/[-–]\s*\d{5,6}\s*$/, '').trim();
      const city = tail || parts[parts.length - 2] || '';
      if (city && city.length <= 40 && !/^\d/.test(city)) {
        cityCounts.set(city, (cityCounts.get(city) || 0) + count);
      }
    }

    res.json({
      success: true,
      data: {
        categories: categories.map(c => ({ value: c._id, count: c.count })),
        owners: owners
          .filter(o => o.user?.length)
          .map(o => ({
            value: String(o._id),
            label: [o.user[0].firstName, o.user[0].lastName].filter(Boolean).join(' ') || o.user[0].email,
            count: o.count,
          })),
        cities: [...cityCounts.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, 100)
          .map(([value, count]) => ({ value, count })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Lightweight list for client pickers (follow-up / communication / contact forms).
 * Unpaginated and field-trimmed on purpose: a <select> needs every option, and the
 * paginated /clients list silently truncated the choices to the first page.
 */
router.get('/clients/options', requireCRM, async (req, res) => {
  try {
    // Escaped: a raw term would let regex metacharacters through, which at best
    // breaks the query and at worst is a denial of service on a 60k collection.
    const searchTerm = String(req.query.search || '').trim().slice(0, 100);
    const searchRegex = searchTerm
      ? new RegExp(searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      : null;
    const clients = await CRMClient.find({
      isActive: true,
      ...deptFilterFor(req.query.department),
      // The sales questionnaire scopes by project *code* ("EFNBMMS") because
      // that is all it knows; admin callers still pass an ObjectId.
      ...(projectMatch(req.query.projectId) || await projectMatchByCode(req.query.projectCode) || {}),
      // Optional server-side search, for pickers over a large project. The CRM
      // holds tens of thousands of clients, so shipping every one to the browser
      // to filter there does not scale and silently truncates at the limit
      // below. Callers that omit `search` keep the original full-list behaviour.
      ...(searchTerm ? {
        $or: ['name', 'contactPerson', 'phone', 'clientId', 'email']
          .map(field => ({ [field]: searchRegex })),
      } : {}),
    })
      // Contact fields travel with the option so the sales questionnaire can
      // prefill Business Information without a second round trip per client.
      .select('name clientId department status contactPerson email phone address')
      .sort({ name: 1 })
      // A search returns a shortlist for a picker, not a dataset; the unfiltered
      // call keeps the original ceiling for the <select>-style pickers.
      .limit(searchRegex ? 50 : 2000)
      .lean();
    res.json({ success: true, data: clients });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Client 360: the record plus every related entity in one round trip, so the
 * detail drawer renders a complete relationship history without N calls.
 */
router.get('/clients/:id/overview', requireCRM, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, error: 'Invalid client id' });
    }

    const client = await CRMClient.findById(id)
      .populate('owner', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName')
      .populate('statusHistory.changedBy', 'firstName lastName')
      .lean();
    if (!client) return res.status(404).json({ success: false, error: 'Client not found' });

    const [contacts, followups, communications] = await Promise.all([
      CRMContact.find({ client: id, isActive: true }).sort({ isPrimary: -1, firstName: 1 }).lean(),
      CRMFollowUp.find({ client: id }).populate('assignedTo', 'firstName lastName').sort({ dueDate: 1 }).lean(),
      CRMCommunication.find({ client: id }).populate('createdBy', 'firstName lastName').sort({ occurredAt: -1 }).limit(100).lean(),
    ]);

    res.json({ success: true, data: { client, contacts, followups, communications } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/clients/:id', requireCRM, async (req, res) => {
  try {
    const client = await CRMClient.findById(req.params.id).populate('owner', 'firstName lastName email').populate('createdBy', 'firstName lastName').lean();
    if (!client) return res.status(404).json({ success: false, error: 'Client not found' });
    res.json({ success: true, data: client });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/clients', requireCRM, async (req, res) => {
  try {
    const client = await CRMClient.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, data: client });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.put('/clients/:id', requireCRM, async (req, res) => {
  try {
    const { status, ...rest } = req.body;
    const client = await CRMClient.findById(req.params.id);
    if (!client) return res.status(404).json({ success: false, error: 'Client not found' });

    const previousStatus = client.status;
    const statusChanged = Boolean(status && status !== previousStatus);

    if (statusChanged) {
      client.statusHistory.push({ fromStatus: previousStatus, toStatus: status, changedBy: req.user._id, reason: req.body.statusReason });
      client.status = status;
    }
    delete rest.statusReason;
    delete rest.statusHistory;
    Object.assign(client, rest);
    await client.save();

    // A stage move is a relationship event: mirror it into the communication
    // timeline so the client 360 reads as one continuous history rather than
    // hiding pipeline movement in a separate tab.
    if (statusChanged) {
      await CRMCommunication.create({
        client: client._id,
        department: client.department === 'both' ? 'media' : client.department,
        type: 'status_change',
        direction: 'internal',
        isInternal: true,
        subject: `Status: ${previousStatus || '—'} → ${status}`,
        body: req.body.statusReason || '',
        createdBy: req.user._id,
      }).catch(() => {});
    }

    res.json({ success: true, data: client });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/clients/:id', requireAdmin, async (req, res) => {
  try {
    await CRMClient.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: 'Client deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Contacts ──────────────────────────────────────────────────────────────────
router.get('/contacts', requireCRM, async (req, res) => {
  try {
    const { department, clientId, search, projectId } = req.query;
    const filter = { isActive: true, ...deptFilterFor(department) };
    if (clientId) filter.client = clientId;
    else Object.assign(filter, (await clientScopeFor(projectId)) || {});
    if (search) filter.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName:  { $regex: search, $options: 'i' } },
      { email:     { $regex: search, $options: 'i' } },
    ];
    const contacts = await CRMContact.find(filter).populate('client', 'name clientId').sort({ isPrimary: -1, createdAt: -1 }).lean();
    res.json({ success: true, data: contacts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/contacts', requireCRM, async (req, res) => {
  try {
    const contact = await CRMContact.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, data: contact });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.put('/contacts/:id', requireCRM, async (req, res) => {
  try {
    const contact = await CRMContact.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!contact) return res.status(404).json({ success: false, error: 'Contact not found' });
    res.json({ success: true, data: contact });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/contacts/:id', requireAdmin, async (req, res) => {
  try {
    await CRMContact.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Statuses ──────────────────────────────────────────────────────────────────
router.get('/statuses', requireCRM, async (req, res) => {
  try {
    const filter = { isActive: true, ...deptFilterFor(req.query.department, 'shared') };
    const statuses = await CRMStatus.find(filter).sort({ department: 1, order: 1 }).lean();
    res.json({ success: true, data: statuses });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/statuses', requireAdmin, async (req, res) => {
  try {
    const status = await CRMStatus.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, data: status });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.put('/statuses/:id', requireAdmin, async (req, res) => {
  try {
    const status = await CRMStatus.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!status) return res.status(404).json({ success: false, error: 'Status not found' });
    res.json({ success: true, data: status });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/statuses/:id', requireAdmin, async (req, res) => {
  try {
    await CRMStatus.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Follow-ups ────────────────────────────────────────────────────────────────
router.get('/followups', requireCRM, async (req, res) => {
  try {
    const { department, status, assignedTo, overdue, clientId, projectId } = req.query;
    const filter = {};
    if (department && department !== 'all') filter.department = department;
    // An explicit client wins over the project scope — it is the narrower ask.
    if (clientId) filter.client = clientId;
    else Object.assign(filter, (await clientScopeFor(projectId)) || {});
    if (assignedTo) filter.assignedTo = assignedTo;
    // 'overdue' is derived (pending + past due), not a stored status, so it must
    // override any status filter rather than sit alongside it.
    if (overdue === 'true') {
      filter.status = 'pending';
      filter.dueDate = { $lt: new Date() };
    } else if (status && status !== 'overdue') {
      filter.status = status;
    } else if (status === 'overdue') {
      filter.status = 'pending';
      filter.dueDate = { $lt: new Date() };
    }

    const followups = await CRMFollowUp.find(filter)
      .populate('client', 'name clientId')
      .populate('assignedTo', 'firstName lastName')
      .sort({ dueDate: 1 })
      .lean();
    res.json({ success: true, data: followups });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/followups', requireCRM, async (req, res) => {
  try {
    const followup = await CRMFollowUp.create({ ...req.body, createdBy: req.user._id });

    // Keep the client's "next follow-up" in step with the earliest pending task,
    // so the Clients table's overdue highlighting reflects reality.
    if (followup.client) await syncNextFollowUp(followup.client);

    const populated = await CRMFollowUp.findById(followup._id)
      .populate('client', 'name clientId')
      .populate('assignedTo', 'firstName lastName')
      .lean();
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.put('/followups/:id', requireCRM, async (req, res) => {
  try {
    const update = { ...req.body };
    if (update.status === 'completed' && !update.completedAt) update.completedAt = new Date();
    const followup = await CRMFollowUp.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('client', 'name clientId')
      .populate('assignedTo', 'firstName lastName');
    if (!followup) return res.status(404).json({ success: false, error: 'Follow-up not found' });

    if (followup.client) await syncNextFollowUp(followup.client._id || followup.client);

    // Completing a follow-up is a contact event worth recording on the timeline.
    if (update.status === 'completed' && followup.client) {
      await CRMCommunication.create({
        client: followup.client._id || followup.client,
        department: followup.department,
        type: followup.type === 'other' ? 'note' : followup.type,
        direction: 'outbound',
        subject: `Follow-up completed: ${followup.type}`,
        body: update.outcome || followup.notes || '',
        createdBy: req.user._id,
      }).catch(() => {});
      await CRMClient.findByIdAndUpdate(followup.client._id || followup.client, { lastContactedAt: new Date() }).catch(() => {});
    }

    res.json({ success: true, data: followup });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/followups/:id', requireAdmin, async (req, res) => {
  try {
    const removed = await CRMFollowUp.findByIdAndDelete(req.params.id);
    if (removed?.client) await syncNextFollowUp(removed.client);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Communications ────────────────────────────────────────────────────────────
router.get('/communications', requireCRM, async (req, res) => {
  try {
    const { department, clientId, type, projectId, page = 1, limit = 30 } = req.query;
    const filter = {};
    if (department && department !== 'all') filter.department = department;
    if (clientId) filter.client = clientId;
    else Object.assign(filter, (await clientScopeFor(projectId)) || {});
    if (type) filter.type = type;

    const skip = (Number(page) - 1) * Number(limit);
    const [comms, total] = await Promise.all([
      CRMCommunication.find(filter).populate('client', 'name clientId').populate('createdBy', 'firstName lastName').sort({ occurredAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      CRMCommunication.countDocuments(filter),
    ]);
    res.json({ success: true, data: comms, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/communications', requireCRM, async (req, res) => {
  try {
    const comm = await CRMCommunication.create({ ...req.body, createdBy: req.user._id });
    // Update client lastContactedAt — but only for real outward contact: an
    // internal note or a system status entry is not "we spoke to the client".
    if (req.body.client && !comm.isInternal && comm.type !== 'status_change') {
      await CRMClient.findByIdAndUpdate(req.body.client, { lastContactedAt: comm.occurredAt || new Date() });
    }
    const populated = await CRMCommunication.findById(comm._id)
      .populate('client', 'name clientId')
      .populate('createdBy', 'firstName lastName')
      .lean();
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/communications/:id', requireAdmin, async (req, res) => {
  try {
    await CRMCommunication.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Pipeline (kanban) ─────────────────────────────────────────────────────────
/**
 * Clients grouped into their configured status columns. Returns the stage
 * definitions alongside the records so the board can render empty stages too —
 * an empty column is meaningful information in a pipeline.
 */
router.get('/pipeline', requireCRM, async (req, res) => {
  try {
    const { department, projectId } = req.query;
    const projFilter = projectMatch(projectId) || {};
    const [stages, clients] = await Promise.all([
      CRMStatus.find({ isActive: true, ...deptFilterFor(department, 'shared') }).sort({ order: 1 }).lean(),
      CRMClient.find({ isActive: true, ...deptFilterFor(department), ...projFilter })
        .select('name clientId status priority department owner nextFollowUpAt lastContactedAt')
        .populate('owner', 'firstName lastName')
        .sort({ updatedAt: -1 })
        .limit(1000)
        .lean(),
    ]);

    // De-duplicate stage names: Media and Marketing both define "Contacted" and
    // "Proposal Sent", which would otherwise render as two identical columns.
    const seen = new Set();
    const columns = [];
    for (const s of stages) {
      if (seen.has(s.name)) continue;
      seen.add(s.name);
      columns.push({ name: s.name, color: s.color, isTerminal: s.isTerminal, clients: [] });
    }

    const byName = new Map(columns.map(c => [c.name, c]));
    const unassigned = [];
    for (const c of clients) {
      const col = byName.get(c.status);
      if (col) col.clients.push(c);
      else unassigned.push(c);
    }
    // Clients whose status matches no configured stage must still be reachable.
    if (unassigned.length) columns.push({ name: 'Unassigned', color: '#94a3b8', clients: unassigned });

    res.json({ success: true, data: columns });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Email Templates ───────────────────────────────────────────────────────────
router.get('/email-templates', requireCRM, async (req, res) => {
  try {
    const { projectId, department } = req.query;
    const projectFilter = projectMatch(projectId);
    if (projectId && projectId !== 'all' && !projectFilter) {
      return res.status(400).json({ success: false, error: 'Invalid project filter.' });
    }
    const filter = { isActive: true, ...deptFilterFor(department, 'shared'), ...projectFilter };
    const templates = await CRMEmailTemplate.find(filter).sort({ name: 1, _id: 1 })
      .populate('project', 'name projectCode').lean();
    res.json({ success: true, data: templates });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/email-templates', requireAdmin, async (req, res) => {
  try {
    const { project } = req.body;
    if (project != null && (!mongoose.isValidObjectId(project) || !await mongoose.model('Project').exists({ _id: project }))) {
      return res.status(400).json({ success: false, error: 'Select an existing project.' });
    }
    const template = await CRMEmailTemplate.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, data: template });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.put('/email-templates/:id', requireAdmin, async (req, res) => {
  try {
    const { project } = req.body;
    if (project != null && (!mongoose.isValidObjectId(project) || !await mongoose.model('Project').exists({ _id: project }))) {
      return res.status(400).json({ success: false, error: 'Select an existing project.' });
    }
    const template = await CRMEmailTemplate.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!template) return res.status(404).json({ success: false, error: 'Template not found' });
    res.json({ success: true, data: template });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/email-templates/:id', requireAdmin, async (req, res) => {
  try {
    await CRMEmailTemplate.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Vendors & Third Parties ───────────────────────────────────────────────────
router.get('/vendors', requireCRM, async (req, res) => {
  try {
    const { department, entityType, projectId } = req.query;
    const filter = { isActive: true, ...deptFilterFor(department), ...projectMatch(projectId) };
    if (entityType) filter.entityType = entityType;
    const vendors = await CRMVendor.find(filter)
      .sort({ name: 1, _id: 1 })
      .populate('project', 'name projectCode')
      .lean();
    res.json({ success: true, data: vendors });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/vendors', requireAdmin, async (req, res) => {
  try {
    const vendor = await CRMVendor.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ success: true, data: vendor });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.put('/vendors/:id', requireAdmin, async (req, res) => {
  try {
    const vendor = await CRMVendor.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!vendor) return res.status(404).json({ success: false, error: 'Vendor not found' });
    res.json({ success: true, data: vendor });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/vendors/:id', requireAdmin, async (req, res) => {
  try {
    await CRMVendor.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Analytics ─────────────────────────────────────────────────────────────────
router.get('/analytics', requireCRM, async (req, res) => {
  try {
    const { department, dateFrom, dateTo, projectId } = req.query;
    const deptFilter = deptFilterFor(department);
    const projFilter  = projectMatch(projectId) || {};
    const clientScope = (await clientScopeFor(projectId)) || {};
    const dateFilter = {};
    if (dateFrom) dateFilter.$gte = new Date(dateFrom);
    if (dateTo) dateFilter.$lte = new Date(dateTo);
    const createdFilter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

    const [clientsByDept, clientsByStatus, followupsByStatus, commsByType] = await Promise.all([
      CRMClient.aggregate([
        { $match: { ...projFilter, isActive: true } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
      CRMClient.aggregate([
        { $match: { ...deptFilter, ...projFilter, isActive: true } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      CRMFollowUp.aggregate([
        { $match: { ...deptFilter, ...clientScope } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      CRMCommunication.aggregate([
        { $match: { ...deptFilter, ...clientScope, ...createdFilter } },
        { $group: { _id: '$type', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({ success: true, data: { clientsByDept, clientsByStatus, followupsByStatus, commsByType } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Spreadsheet import (project-wise) ─────────────────────────────────────────
// Two phases: /import/analyze reads and reports without writing; /import/commit
// persists. The operator always sees counts and row-level issues before any
// record is created.

const sendImportError = (res, err) => res
  .status(Number(err.statusCode) || 500)
  .json({ success: false, error: err.message || 'Import failed' });

/** Projects available to scope an import to. */
router.get('/import/projects', requireCRM, async (req, res) => {
  try {
    const Project = mongoose.model('Project');
    const projects = await Project.find({ isActive: { $ne: false } })
      .select('name projectCode status themeColor')
      .sort({ name: 1 })
      .limit(500)
      .lean();
    res.json({ success: true, data: projects });
  } catch (err) {
    sendImportError(res, err);
  }
});

/** A blank .xlsx with exactly the headers detection expects. */
router.get('/import/template', requireCRM, (req, res) => {
  try {
    const buffer = crmImport.buildTemplate();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="crm-import-template.xlsx"');
    res.send(buffer);
  } catch (err) {
    sendImportError(res, err);
  }
});

/** Phase 1 — parse, detect columns, validate. Writes nothing. */
router.post('/import/analyze', requireCRM, uploadSpreadsheet('file'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ success: false, error: 'Attach a CSV, XLSX or XLS file.' });
    }
    // The mapping arrives as a JSON string in multipart form data.
    let mapping;
    if (req.body.mapping) {
      try { mapping = JSON.parse(req.body.mapping); }
      catch { return res.status(422).json({ success: false, error: 'Column mapping is not valid JSON.' }); }
    }
    const data = await crmImport.analyzeFile({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mapping,
      sheet: req.body.sheet || undefined,
      department: req.body.department || 'media',
    });
    res.json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

/** Phase 2 — persist into the chosen project. */
router.post('/import/commit', requireCRM, uploadSpreadsheet('file'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ success: false, error: 'Attach a CSV, XLSX or XLS file.' });
    }
    let mapping;
    if (req.body.mapping) {
      try { mapping = JSON.parse(req.body.mapping); }
      catch { return res.status(422).json({ success: false, error: 'Column mapping is not valid JSON.' }); }
    }
    const data = await crmImport.commitImport({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mapping,
      sheet: req.body.sheet || undefined,
      projectId: req.body.projectId,
      department: req.body.department || 'media',
      mode: req.body.mode || 'skip',
      actorId: req.user._id,
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

/** Import history. */
router.get('/import/batches', requireCRM, async (req, res) => {
  try {
    const data = await crmImport.listBatches({ projectId: req.query.projectId, limit: req.query.limit });
    res.json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

/** Undo an import. Admin-only: it deletes records. */
router.delete('/import/batches/:batchId', requireAdmin, async (req, res) => {
  try {
    const data = await crmImport.revertBatch({ batchId: req.params.batchId, actorId: req.user._id });
    res.json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

/** The project-wise CRM rollup. */
router.get('/projects/breakdown', requireCRM, async (req, res) => {
  try {
    const data = await crmImport.getProjectBreakdown({ department: req.query.department });
    res.json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

// ── Export ────────────────────────────────────────────────────────────────────
// Server-side so an export covers the whole filtered set, not just the page the
// browser happens to be holding, and so refs (owner, project) resolve to names.

const sendFile = (res, { buffer, filename, contentType }) => {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
};

router.get('/export/clients', requireCRM, async (req, res) => {
  try {
    sendFile(res, await crmExport.exportClients(req.query));
  } catch (err) {
    sendImportError(res, err);
  }
});

router.get('/export/followups', requireCRM, async (req, res) => {
  try {
    sendFile(res, await crmExport.exportFollowUps(req.query));
  } catch (err) {
    sendImportError(res, err);
  }
});

// ── Bulk actions ──────────────────────────────────────────────────────────────
// Each takes an explicit `ids` array. There is no filter-based bulk write by
// design — see services/crmBulk.service.js.

/** Wraps a bulk handler so every one reports errors the same way. */
const bulkRoute = (handler) => async (req, res) => {
  try {
    const data = await handler({ ...req.body, actorId: req.user._id });
    res.json({ success: true, data });
  } catch (err) {
    res.status(Number(err.statusCode) || 500).json({ success: false, error: err.message });
  }
};

router.post('/clients/bulk/status',     requireCRM,   bulkRoute(crmBulk.bulkStatus));
router.post('/clients/bulk/owner',      requireCRM,   bulkRoute(crmBulk.bulkOwner));
router.post('/clients/bulk/priority',   requireCRM,   bulkRoute(crmBulk.bulkPriority));
router.post('/clients/bulk/project',    requireCRM,   bulkRoute(crmBulk.bulkProject));
router.post('/clients/bulk/department', requireCRM,   bulkRoute(crmBulk.bulkDepartment));
// Deactivation is admin-only, matching DELETE /clients/:id.
router.post('/clients/bulk/deactivate', requireAdmin, bulkRoute(crmBulk.bulkDeactivate));

// ── Activity feed ─────────────────────────────────────────────────────────────
/**
 * Cross-client activity, newest first.
 *
 * The client 360 already shows one client's timeline. This is the other view an
 * operator needs: what has happened across the whole desk today, so handovers
 * and stand-ups do not require opening records one at a time.
 */
router.get('/activity', requireCRM, async (req, res) => {
  try {
    const { department, type, clientId, userId, days, projectId, page = 1, limit = 30 } = req.query;

    const filter = {};
    if (department && department !== 'all') filter.department = department;
    if (type) filter.type = type;
    if (clientId && mongoose.isValidObjectId(clientId)) filter.client = clientId;
    else Object.assign(filter, (await clientScopeFor(projectId)) || {});
    if (userId && mongoose.isValidObjectId(userId)) filter.createdBy = userId;
    if (days) {
      const n = Math.min(Number(days) || 7, 365);
      filter.occurredAt = { $gte: new Date(Date.now() - n * 24 * 60 * 60 * 1000) };
    }

    const capped = Math.min(Number(limit) || 30, 100);
    const skip = (Math.max(Number(page), 1) - 1) * capped;

    const [items, total] = await Promise.all([
      CRMCommunication.find(filter)
        .populate('client', 'name clientId status department')
        .populate('createdBy', 'firstName lastName email')
        .sort({ occurredAt: -1 })
        .skip(skip)
        .limit(capped)
        .lean(),
      CRMCommunication.countDocuments(filter),
    ]);

    res.json({ success: true, data: items, total, page: Number(page), pages: Math.ceil(total / capped) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Reminders ─────────────────────────────────────────────────────────────────
/**
 * The follow-up workload, bucketed by urgency.
 *
 * Buckets are computed server-side from one query rather than letting the UI
 * fetch everything and slice it: "overdue" and "today" depend on the current
 * time, and a browser with a skewed clock or a stale tab would put tasks in the
 * wrong bucket — the one thing a reminder list must never do.
 */
router.get('/reminders', requireCRM, async (req, res) => {
  try {
    const { department, assignedTo, projectId } = req.query;

    const filter = { status: 'pending' };
    if (department && department !== 'all') filter.department = department;
    if (assignedTo && mongoose.isValidObjectId(assignedTo)) filter.assignedTo = assignedTo;
    Object.assign(filter, (await clientScopeFor(projectId)) || {});

    const now = new Date();
    const endOfToday = new Date(now); endOfToday.setHours(23, 59, 59, 999);
    const endOfWeek = new Date(endOfToday.getTime() + 7 * 24 * 60 * 60 * 1000);

    const items = await CRMFollowUp.find(filter)
      .populate('client', 'name clientId status department priority')
      .populate('assignedTo', 'firstName lastName email')
      .sort({ dueDate: 1 })
      .limit(500)
      .lean();

    const buckets = { overdue: [], today: [], thisWeek: [], later: [] };
    for (const f of items) {
      const due = f.dueDate ? new Date(f.dueDate) : null;
      if (!due) { buckets.later.push(f); continue; }
      if (due < now) buckets.overdue.push(f);
      else if (due <= endOfToday) buckets.today.push(f);
      else if (due <= endOfWeek) buckets.thisWeek.push(f);
      else buckets.later.push(f);
    }

    res.json({
      success: true,
      data: buckets,
      counts: {
        overdue: buckets.overdue.length,
        today: buckets.today.length,
        thisWeek: buckets.thisWeek.length,
        later: buckets.later.length,
        total: items.length,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** Snooze a follow-up by pushing its due date out. */
router.put('/followups/:id/snooze', requireCRM, async (req, res) => {
  try {
    const days = Math.min(Math.max(Number(req.body.days) || 1, 1), 90);
    const followup = await CRMFollowUp.findById(req.params.id);
    if (!followup) return res.status(404).json({ success: false, error: 'Follow-up not found' });
    if (followup.status !== 'pending') {
      return res.status(409).json({ success: false, error: 'Only a pending follow-up can be snoozed.' });
    }

    // Snooze from today, not from the original due date: a task three weeks
    // overdue snoozed "by 1 day" must land tomorrow, not three weeks ago.
    const base = new Date();
    base.setDate(base.getDate() + days);
    followup.dueDate = base;
    await followup.save();

    if (followup.client) await syncNextFollowUp(followup.client);

    const populated = await CRMFollowUp.findById(followup._id)
      .populate('client', 'name clientId')
      .populate('assignedTo', 'firstName lastName')
      .lean();
    res.json({ success: true, data: populated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ── Influencers ───────────────────────────────────────────────────────────────
// Creators are a separate collection from clients (reach/rate-card fields a
// client record has no place for), so they carry their own CRUD and their own
// import endpoints rather than overloading /clients with a type flag.

router.get('/influencers', requireCRM, async (req, res) => {
  try {
    const { department, status, platform, tier, category, search, projectId, importBatch,
            page = 1, limit = 20 } = req.query;

    const filter = { isActive: true, ...deptFilterFor(department) };
    if (status) filter.status = status;
    if (platform) filter.platform = platform;
    if (tier) filter.tier = tier;
    if (category) filter.category = { $regex: `^${category}$`, $options: 'i' };
    if (projectId === 'unassigned') filter.project = null;
    else if (projectId && mongoose.isValidObjectId(projectId)) filter.project = projectId;
    if (importBatch) filter.importBatch = importBatch;
    if (search) filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { handle: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { category: { $regex: search, $options: 'i' } },
      { influencerId: { $regex: search, $options: 'i' } },
    ];

    const skip = (Number(page) - 1) * Number(limit);
    const [influencers, total] = await Promise.all([
      CRMInfluencer.find(filter)
        .sort({ followers: -1, updatedAt: -1 })
        .skip(skip).limit(Number(limit))
        .populate('owner', 'firstName lastName email')
        .populate('project', 'name projectCode')
        .lean(),
      CRMInfluencer.countDocuments(filter),
    ]);

    // Post counts for the visible page only — one grouped query rather than a
    // lookup per row, so the roster cost does not grow with the roster.
    const counts = await CRMInfluencerPost.aggregate([
      { $match: { influencer: { $in: influencers.map(i => i._id) }, isActive: true } },
      { $group: { _id: '$influencer', count: { $sum: 1 } } },
    ]);
    const byId = Object.fromEntries(counts.map(c => [String(c._id), c.count]));
    const rows = influencers.map(i => ({ ...i, postCount: byId[String(i._id)] || 0 }));

    res.json({ success: true, data: rows, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** Headline reach/engagement figures for the Influencers dashboard tiles. */
router.get('/influencers/stats', requireCRM, async (req, res) => {
  try {
    const filter = { isActive: true, ...deptFilterFor(req.query.department), ...(projectMatch(req.query.projectId) || {}) };
    const [totals] = await CRMInfluencer.aggregate([
      { $match: filter },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        // $avg and $sum ignore nulls, so creators whose metrics were never
        // captured do not drag the averages toward zero.
        totalReach: { $sum: '$followers' },
        avgEngagement: { $avg: '$engagementRate' },
        withMetrics: { $sum: { $cond: [{ $ne: ['$followers', null] }, 1, 0] } },
      } },
    ]);

    const [byTier, byPlatform, byStatus] = await Promise.all([
      CRMInfluencer.aggregate([{ $match: filter }, { $group: { _id: '$tier', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      CRMInfluencer.aggregate([{ $match: filter }, { $group: { _id: '$platform', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      CRMInfluencer.aggregate([{ $match: filter }, { $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    ]);

    // Posts belong to a creator, so the count has to follow the same scope the
    // tiles above use — otherwise a project view shows its own creators beside a
    // global post total.
    const scopedIds = await CRMInfluencer.find(filter).select('_id').lean();
    const totalPosts = await CRMInfluencerPost.countDocuments({
      isActive: true,
      influencer: { $in: scopedIds.map(i => i._id) },
    });

    res.json({ success: true, data: {
      total: totals?.total || 0,
      totalPosts,
      totalReach: totals?.totalReach || 0,
      avgEngagement: totals?.avgEngagement ?? null,
      withMetrics: totals?.withMetrics || 0,
      byTier, byPlatform, byStatus,
    } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Influencer spreadsheet import ─────────────────────────────────────────────
// Same two-phase contract as the client importer: /analyze writes nothing.

router.get('/influencers/import/template', requireCRM, (req, res) => {
  try {
    const buffer = crmInfluencerImport.buildTemplate();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="crm-influencer-template.xlsx"');
    res.send(buffer);
  } catch (err) {
    sendImportError(res, err);
  }
});

router.post('/influencers/import/analyze', requireCRM, uploadSpreadsheet('file'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ success: false, error: 'Attach a CSV, XLSX or XLS file.' });
    }
    let mapping;
    if (req.body.mapping) {
      try { mapping = JSON.parse(req.body.mapping); }
      catch { return res.status(422).json({ success: false, error: 'Column mapping is not valid JSON.' }); }
    }
    const data = await crmInfluencerImport.analyzeFile({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mapping,
      sheet: req.body.sheet || undefined,
      department: req.body.department || 'marketing',
    });
    res.json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

router.post('/influencers/import/commit', requireCRM, uploadSpreadsheet('file'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ success: false, error: 'Attach a CSV, XLSX or XLS file.' });
    }
    let mapping;
    if (req.body.mapping) {
      try { mapping = JSON.parse(req.body.mapping); }
      catch { return res.status(422).json({ success: false, error: 'Column mapping is not valid JSON.' }); }
    }
    const data = await crmInfluencerImport.commitImport({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mapping,
      sheet: req.body.sheet || undefined,
      projectId: req.body.projectId,
      department: req.body.department || 'marketing',
      mode: req.body.mode || 'skip',
      actorId: req.user._id,
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

router.get('/influencers/import/batches', requireCRM, async (req, res) => {
  try {
    const data = await crmInfluencerImport.listBatches({
      projectId: req.query.projectId, limit: req.query.limit,
    });
    res.json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

/** Undo an influencer import. Admin-only: it deletes records. */
router.delete('/influencers/import/batches/:batchId', requireAdmin, async (req, res) => {
  try {
    const data = await crmInfluencerImport.revertBatch({
      batchId: req.params.batchId, actorId: req.user._id,
    });
    res.json({ success: true, data });
  } catch (err) {
    sendImportError(res, err);
  }
});

/** The content filed against one creator, newest first. */
router.get('/influencers/:id/posts', requireCRM, async (req, res) => {
  try {
    const posts = await CRMInfluencerPost.find({ influencer: req.params.id, isActive: true })
      .sort({ postedAt: -1, createdAt: -1 })
      .limit(500)
      .lean();
    res.json({ success: true, data: posts, total: posts.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/influencers/:id', requireCRM, async (req, res) => {
  try {
    const influencer = await CRMInfluencer.findById(req.params.id)
      .populate('owner', 'firstName lastName email')
      .populate('project', 'name projectCode')
      .lean();
    if (!influencer) return res.status(404).json({ success: false, error: 'Influencer not found' });
    res.json({ success: true, data: influencer });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/influencers', requireCRM, async (req, res) => {
  try {
    const influencer = await new CRMInfluencer({ ...req.body, createdBy: req.user._id }).save();
    res.status(201).json({ success: true, data: influencer });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.put('/influencers/:id', requireCRM, async (req, res) => {
  try {
    const existing = await CRMInfluencer.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Influencer not found' });

    // A stage change is recorded on the timeline rather than silently replacing
    // the previous value, matching how client status moves are tracked.
    if (req.body.status && req.body.status !== existing.status) {
      existing.statusHistory.push({
        fromStatus: existing.status,
        toStatus: req.body.status,
        changedBy: req.user._id,
        reason: req.body.statusReason || undefined,
      });
    }
    Object.assign(existing, req.body);
    await existing.save();
    res.json({ success: true, data: existing });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/** Soft delete, so an archived creator keeps their history and import lineage. */
router.delete('/influencers/:id', requireAdmin, async (req, res) => {
  try {
    const influencer = await CRMInfluencer.findByIdAndUpdate(
      req.params.id, { isActive: false }, { new: true },
    );
    if (!influencer) return res.status(404).json({ success: false, error: 'Influencer not found' });
    res.json({ success: true, data: influencer });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;
