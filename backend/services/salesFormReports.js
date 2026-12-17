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
    // A project may now hold one link per buyer category, so this matches the
    // composite `PROJECT:category` ids as well as legacy bare-code ones.
    Link.find(project
      ? { $or: [{ projectCode: project }, { _id: project }, { _id: new RegExp(`^${project}:`) }] }
      : {}).populate('owner', 'firstName lastName email isActive').lean(),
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
  // Visits and submissions are recorded against a project code, not a link, so
  // a project's traffic cannot be split per category: it is reported once on
  // the project row, which lists whichever links exist beneath it.
  const codeOf = id => String(id || '').split(':')[0];
  const linkCode = l => l.projectCode || codeOf(l._id);
  const codes = new Set([...links.map(linkCode), ...responses.map(r => r._id), ...data.projects.map(p => p._id)]);
  // One row per public link, so every product + buyer category pair shows its
  // own unique URL. Collapsing them onto a project row made EFNBMMS read
  // "Vendor, Restaurant" against a single link, hiding the second form.
  const forms = [...codes].flatMap(code => {
    const own = links.filter(l => linkCode(l) === code);
    const response = responses.find(r => r._id === code);
    const traffic = data.projects.find(p => p._id === code);
    const name = products.get(code) || code || 'Unassigned';
    // Visits and submissions are recorded against a project code, not a link,
    // so per-link traffic cannot be derived. It is attributed to the first row
    // of the project and zeroed on its siblings rather than counted repeatedly,
    // which would inflate every total on the page.
    const rowFor = (link, i) => ({
      code,
      id: link?._id || code,
      name,
      key: link && products.has(code) ? link.key : null,
      category: link ? categories.get(link.categoryId) : undefined,
      categoryId: link?.categoryId,
      canEdit: Boolean(link && (admin || (user?._id && String(link.owner?._id) === String(user._id)))),
      owner: link?.owner?.isActive ? actor(link.owner) : 'Unassigned',
      total: i ? 0 : response?.total || 0,
      shared: i ? 0 : response?.shared || 0,
      latest: i ? undefined : response?.latest,
      views: i ? 0 : traffic?.views || 0,
      starts: i ? 0 : traffic?.starts || 0,
      completions: i ? 0 : traffic?.completions || 0,
    });
    // A project with responses but no link still needs its row.
    return own.length ? own.map(rowFor) : [rowFor(null, 0)];
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)
    || String(a.categoryId).localeCompare(String(b.categoryId)));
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
