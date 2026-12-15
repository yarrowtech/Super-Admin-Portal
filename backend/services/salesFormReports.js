const Visit = require('../models/department/SalesFormVisit');
const Query = require('../models/department/SalesQuery');
const Link = require('../models/department/SalesFormLink');
const { notifyFormVisit } = require('./socketRegistry');

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const getSince = days => [7, 30, 90].includes(Number(days))
  ? new Date(Date.now() - Number(days) * 86400000) : null;

async function track(project, body, stage) {
  const { visitId, sessionId, device } = body;
  if (![visitId, sessionId].every(id => typeof id === 'string' && uuid.test(id))) return false;
  const now = new Date();
  // Keep the earliest timestamps even when the first interaction arrives before the open.
  const times = { opened: now };
  if (stage !== 'open') times.started = now;
  if (stage === 'complete') times.completed = now;
  await Visit.updateOne({ _id: visitId, project, session: sessionId }, {
    $min: times,
    $setOnInsert: { device: ['Desktop', 'Mobile', 'Tablet'].includes(device) ? device : 'Unknown' },
  }, { upsert: true });
  return true;
}

async function recordVisit(req, res, next) {
  try {
    const { stage } = req.body || {};
    if (!['open', 'start'].includes(stage) || !await track(req.sharedForm.project.code, req.body, stage)) {
      return res.status(400).json({ error: 'Invalid form visit' });
    }
    notifyFormVisit();
    return res.sendStatus(204);
  } catch (error) { next(error); }
}

const count = field => ({ $sum: { $cond: ['$' + field, 1, 0] } });
const actor = user => [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Sales team';

async function report({ project, days }, products, categories, projectSlug, user, admin) {
  const since = getSince(days);
  const visits = since ? { opened: { $gte: since } } : {};
  const submissions = since ? { createdAt: { $gte: since } } : {};
  if (project) {
    visits.project = project;
    submissions.$or = [{ 'project.code': project }, { 'projects.code': project }];
  }
  const [links, stats, responses, recent, interactions] = await Promise.all([
    Link.find(project ? { _id: project } : {}).populate('owner', 'firstName lastName email isActive').lean(),
    Visit.aggregate([{ $match: visits }, { $facet: {
      projects: [{ $group: { _id: '$project', views: { $sum: 1 }, starts: count('started'), completions: count('completed') } }],
      devices: [{ $group: { _id: '$device', views: { $sum: 1 }, completions: count('completed') } }],
      sessions: [{ $group: { _id: '$session' } }, { $count: 'total' }],
      daily: [{ $group: { _id: { $dateToString: { date: '$opened', format: '%Y-%m-%d', timezone: 'Asia/Kolkata' } },
        views: { $sum: 1 }, starts: count('started'), completions: count('completed') } },
        { $sort: { _id: -1 } }, { $limit: 30 }],
    } }]),
    Query.aggregate([{ $match: submissions }, { $group: {
      _id: project ? { $literal: project } : { $ifNull: ['$project.code', { $arrayElemAt: ['$projects.code', 0] }] },
      total: { $sum: 1 }, shared: count('viaPublicForm'), latest: { $max: '$createdAt' },
    } }]),
    Query.find(submissions).select('project projects buyerName businessName createdAt viaPublicForm submittedBy')
      .sort({ createdAt: -1 }).limit(50).populate('submittedBy', 'firstName lastName email').lean(),
    Visit.find(visits).sort({ opened: -1 }).limit(50).lean(),
  ]);
  const data = stats[0];
  const codes = new Set([...links.map(l => l._id), ...responses.map(r => r._id), ...data.projects.map(p => p._id)]);
  const forms = [...codes].map(code => {
    const link = links.find(l => l._id === code);
    const response = responses.find(r => r._id === code);
    const traffic = data.projects.find(p => p._id === code);
    return {
      code, name: products.get(code) || code || 'Unassigned',
      key: link && products.has(code) ? projectSlug(code) : null,
      category: categories.get(link?.categoryId),
      categoryId: link?.categoryId,
      canEdit: Boolean(link && (admin || (user?._id && String(link.owner?._id) === String(user._id)))),
      owner: link?.owner?.isActive ? actor(link.owner) : 'Unassigned',
      total: response?.total || 0, shared: response?.shared || 0, latest: response?.latest,
      views: traffic?.views || 0, starts: traffic?.starts || 0, completions: traffic?.completions || 0,
    };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const activity = recent.map(row => ({
    time: row.createdAt, project: row.project?.name || row.projects?.[0]?.name,
    action: 'Submitted', user: row.viaPublicForm ? 'Public form' : actor(row.submittedBy),
    detail: row.businessName || row.buyerName,
  }));
  for (const visit of interactions) {
    for (const [field, action] of [['opened', 'Opened'], ['started', 'Started']]) {
      if (visit[field]) activity.push({ time: visit[field], project: products.get(visit.project),
        action, user: 'Anonymous visitor', detail: visit.device });
    }
  }
  return { forms, sessions: data.sessions[0]?.total || 0, devices: data.devices, daily: data.daily,
    activity: activity.sort((a, b) => b.time - a.time).slice(0, 50) };
}

module.exports = { getSince, track, recordVisit, report };
