const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../models/auth/User');
const SalesQuery = require('../models/department/SalesQuery');
const sales = require('../controllers/department/sales.controller');
const routes = require('../routes/sales.routes');
const { registerSocket } = require('../services/socketRegistry');

test('public questionnaires keep their product, category and sales owner', async t => {
  const db = await MongoMemoryServer.create();
  t.after(async () => {
    await mongoose.disconnect();
    await db.stop();
  });
  await mongoose.connect(db.getUri());
  // `email` carries a unique index, so each fixture needs its own: two users
  // sharing a missing address collide on a single `null` key.
  const owner = { _id: new mongoose.Types.ObjectId(), isActive: true, role: 'media_sales', department: 'media', email: 'owner@test.local' };
  await User.collection.insertOne(owner);
  const teammate = { ...owner, _id: new mongoose.Types.ObjectId(), email: 'teammate@test.local' };
  await User.collection.insertOne(teammate);
  const app = express();
  app.use(express.json());
  app.use('/manage', (req, res, next) => {
    req.user = req.query.other ? teammate : owner;
    next();
  });
  app.get('/manage/report', sales.formReport);
  app.put('/manage/forms/:code', sales.updateForm);
  app.put('/manage/product-groups', sales.updateProductGroups);
  app.get('/manage/questions', sales.listQuestions);
  app.post('/manage/questions', sales.createQuestion);
  app.put('/manage/questions/:id', sales.updateQuestion);
  app.delete('/manage/questions/:id', sales.deleteQuestion);
  app.get('/report', sales.formReport);
  app.get('/team', (req, res) => {
    req.user = teammate;
    return sales.listQueries(req, res);
  });
  app.put('/team/:id', (req, res) => {
    req.user = teammate;
    return sales.updateQuery(req, res);
  });
  app.post('/create', (req, res, next) => {
    req.user = req.body.teammate ? teammate : owner;
    return sales.createFormLink(req, res, next);
  });
  app.use(routes);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const events = [];
  registerSocket({ to: room => ({ emit: (...args) => events.push([room, ...args]) }) });
  t.after(() => registerSocket(null));
  assert.equal((await fetch(base + '/forms/unknown')).status, 404);
  const keys = new Set();
  // The public key carries the buyer category, so one product can host several
  // questionnaires. A bare product slug is NOT the canonical key: returning one
  // redirected visitors from a working link onto a URL that resolves to nothing.
  for (const [projectCode, categoryId, label, product] of [
    ['ERMS', 'vendor', 'Vendor', 'erms'],
    ['EEC', 'store-owner', 'Store Owner', 'edifyeight'],
    ['BETTERPASS', 'vendor', 'Vendor', 'better-pass'],
  ]) {
    const slug = `${product}-${categoryId}`;
    const create = async (other = false) => (await fetch(base + '/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectCode, categoryId: other ? 'retailer' : categoryId, teammate: other }),
    })).json();
    const results = await Promise.all(Array.from({ length: 6 }, () => create()));
    const key = results[0].data.key;
    assert.equal(key, slug);
    assert.ok(results.every(result => result.data.key === key));
    assert.equal(keys.has(key), false);
    keys.add(key);
    // A second buyer category is its own questionnaire with its own URL, not a
    // rename of the first: both must keep resolving side by side.
    const retailer = (await create(true)).data;
    assert.deepEqual(retailer, {
      key: `${product}-retailer`,
      categoryId: 'retailer',
      categoryLabel: 'Retailer',
    });
    assert.notEqual(retailer.key, key);
    // Re-requesting the original category still returns the original link.
    assert.equal((await create()).data.key, key);
    const url = base + '/forms/' + key;
    const { data } = await (await fetch(url)).json();
    assert.equal(data.project.code, projectCode);
    assert.equal(data.key, slug);
    assert.equal(data.categoryId, categoryId);
    assert.ok(data.questions.length);
    assert.equal(data.owner, undefined);
    const body = new FormData();
    body.append('buyerName', 'Test Buyer');
    body.append('project', JSON.stringify({ code: 'OTHER', name: 'Other' }));
    body.append('buyerCategory', 'Other');
    body.append('answers', JSON.stringify(data.questions.map(q => ({ question: q.question, answer: q.options[0] || 'Yes' }))));
    const response = await fetch(url, { method: 'POST', body });
    assert.equal(response.status, 201);
    assert.deepEqual(events.pop(), ['sales:reports', 'sales:changed']);
    const receipt = await response.json();
    assert.equal(receipt.success, true);
    assert.ok(receipt.data.submissionRef);
    assert.deepEqual(Object.keys(receipt.data).sort(), ['savedAt', 'submissionRef']);
    const record = await SalesQuery.collection.findOne({ submissionRef: receipt.data.submissionRef });
    assert.equal(record.createdAt.toISOString(), receipt.data.savedAt);
    assert.equal(record.project.code, projectCode);
    assert.equal(record.buyerCategory, label);
    assert.equal(record.submittedBy.toString(), owner._id.toString());
    assert.equal(record.viaPublicForm, true);
    assert.equal(record.answers.length, data.questions.length);
    const fail = t.mock.method(SalesQuery.collection, 'insertOne', async () => {
      throw new Error('Simulated database write failure');
    });
    const emitted = events.length;
    try {
      const failed = await fetch(url, { method: 'POST', body });
      assert.equal(failed.status, 500);
      assert.equal((await failed.json()).success, false);
      // A rejected write must announce nothing: no NEW event since the failure.
      assert.equal(events.length, emitted);
      assert.equal(await SalesQuery.countDocuments({ 'project.code': projectCode }), 1);
    } finally {
      fail.mock.restore();
    }
  }
  const links = require('../models/department/SalesFormLink');
  const manage = (method, path, body) => fetch(base + '/manage/' + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  // Addressed by its canonical key: the loop above gave ERMS a second
  // questionnaire, so the bare product slug is deliberately ambiguous now.
  const readForm = async () => (await (await fetch(base + '/forms/erms-vendor')).json()).data;
  const SalesQuestion = require('../models/department/SalesQuestion');
  await SalesQuestion.create({ projectCode: 'ERMS', formType: 'generic', question: 'What is your average monthly sales turnover?' });
  const initial = await readForm();
  assert.ok(initial.questions.every(q => !q.question.includes('sales turnover')));
  const editor = (await (await manage('GET', 'questions?projectCode=ERMS')).json()).data;
  assert.equal(editor.canEdit, true);
  assert.equal(editor.questions.length, initial.questions.length);
  const catalog = { groups: [{ label: 'Footwear', subcategories: ['Sneakers', 'Others'] }] };
  // Questions and product groups are shared by every category of a product, so
  // the teammate — owner of the ERMS retailer link — may edit them too. The
  // boundary being guarded is a sales user with no ERMS questionnaire at all.
  assert.equal((await manage('PUT', 'product-groups?other=1', catalog)).status, 200);
  const stranger = { ...owner, _id: new mongoose.Types.ObjectId(), email: 'stranger@test.local' };
  await User.collection.insertOne(stranger);
  app.put('/stranger/product-groups', (req, res, next) => { req.user = stranger; next(); }, sales.updateProductGroups);
  const refused = await fetch(base + '/stranger/product-groups', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(catalog),
  });
  assert.ok([401, 403].includes(refused.status), `expected a denial, got ${refused.status}`);
  assert.equal((await manage('PUT', 'product-groups', catalog)).status, 200);
  assert.deepEqual((await readForm()).productGroups, [{ label: 'Footwear', subcategories: ['Sneakers'] }]);
  assert.equal((await manage('PUT', 'product-groups', { groups: [] })).status, 200);
  assert.deepEqual((await readForm()).productGroups, []);
  const questionPath = 'questions/' + initial.questions[0]._id;
  const change = { question: 'What is your preferred delivery window?', options: ['Morning', 'Evening'] };
  // The teammate owns an ERMS questionnaire, so ERMS questions are theirs to
  // edit as well; moving a question to a product they own nothing of is not.
  assert.equal((await manage('PUT', questionPath + '?other=1', change)).status, 200);
  assert.equal((await manage('PUT', questionPath, { projectCode: 'EEC' })).status, 403);
  assert.equal((await manage('PUT', questionPath, change)).status, 200);
  const updated = await readForm();
  assert.equal(updated.questions.length, initial.questions.length);
  assert.equal(updated.questions[0].question, change.question);
  assert.deepEqual(updated.questions[0].options, change.options);
  const past = await SalesQuery.findOne({ 'project.code': 'ERMS' });
  assert.equal(past.answers[0].question, initial.questions[0].question);
  const added = await manage('POST', 'questions', { projectCode: 'ERMS', question: 'Delivery notes?', section: 'products' });
  const addedId = (await added.json()).data.question._id;
  assert.equal((await manage('PUT', 'questions/' + addedId, { order: -1 })).status, 200);
  assert.equal((await readForm()).questions[0]._id, addedId);
  assert.equal((await readForm()).questions[0].section, 'products');
  assert.equal((await manage('DELETE', questionPath)).status, 200);
  assert.equal((await readForm()).questions.length, initial.questions.length);
  // ERMS now has two questionnaires, so the bare code addresses neither: the
  // link is named by its own id. A stranger is still refused.
  assert.equal((await manage('PUT', 'forms/ERMS', { categoryId: 'retailer' })).status, 404);
  // The product already has a retailer questionnaire, so moving this one onto
  // that category is refused rather than silently replacing it.
  assert.equal((await manage('PUT', 'forms/ERMS:vendor', { categoryId: 'retailer' })).status, 409);
  assert.equal((await manage('PUT', 'forms/ERMS:vendor', { categoryId: 'wholesaler' })).status, 200);
  assert.equal((await readForm()).categoryId, 'wholesaler');
  // Changing the category must not change the public URL: the link already
  // sent to customers keeps working.
  assert.equal((await readForm()).key, 'erms-vendor');
  // The report's canEdit is strictly per-link ownership, so each user sees it
  // set on their own questionnaire and clear on their colleague's.
  for (const [other, mine] of [[false, 'ERMS:wholesaler'], [true, 'ERMS:retailer']]) {
    const result = await manage('GET', 'report?project=ERMS' + (other ? '&other=1' : ''));
    const forms = (await result.json()).data.forms;
    assert.equal(forms.find(f => f.id === mine).canEdit, true, `owner of ${mine} may edit it`);
    assert.equal(forms.filter(f => f.id !== mine && f.canEdit).length, 0, `only ${mine} is editable`);
  }
  // An opaque legacy key still resolves, and the response always reports the
  // key actually stored, so a visitor is never redirected to a dead URL.
  await links.updateOne({ _id: 'ERMS:wholesaler' }, { $set: { key: 'aB3kP9xQ' } });
  const { data: legacy } = await (await fetch(base + '/forms/aB3kP9xQ')).json();
  assert.equal(legacy.key, 'aB3kP9xQ');
  await links.updateOne({ _id: 'ERMS:wholesaler' }, { $set: { key: 'erms-vendor' } });
  await User.collection.updateOne({ _id: owner._id }, { $set: { isActive: false } });
  const url = base + '/forms/erms-vendor';
  assert.equal((await fetch(url)).status, 200);
  const response = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ buyerName: 'New buyer' }),
  });
  assert.equal(response.status, 201);
  const { data } = await response.json();
  const record = await SalesQuery.findOne({ submissionRef: data.submissionRef });
  assert.equal(record.project.code, 'ERMS');
  assert.equal(record.submittedBy, undefined);
  const visit = {
    visitId: require('node:crypto').randomUUID(), sessionId: require('node:crypto').randomUUID(), device: 'Mobile',
  };
  const send = (path, data) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  for (const stage of ['open', 'open', 'start']) {
    assert.equal((await send(url + '/visits', { ...visit, stage })).status, 204);
  }
  assert.equal((await send(url + '/visits', { ...visit, stage: 'complete' })).status, 400);
  assert.equal((await send(url, { ...visit, buyerName: 'Tracked buyer' })).status, 201);
  assert.equal((await send(url + '/visits', { ...visit, visitId: require('node:crypto').randomUUID(), stage: 'open' })).status, 204);
  const report = (await (await fetch(base + '/report?project=ERMS&days=7')).json()).data;
  assert.equal(report.sessions, 1);
  // ERMS has two questionnaires. Traffic is recorded per project, not per
  // link, so it lands on the first row and is zeroed on its sibling rather
  // than double-counted.
  assert.equal(report.forms.length, 2);
  const [form, sibling] = report.forms;
  assert.deepEqual([form.views, form.starts, form.completions, form.total, form.shared], [2, 1, 1, 3, 3]);
  assert.deepEqual([sibling.views, sibling.starts, sibling.completions, sibling.total, sibling.shared], [0, 0, 0, 0, 0]);
  assert.equal(report.devices[0]._id, 'Mobile');
  assert.equal(report.daily[0].views, 2);
  assert.ok(report.activity.some(item => item.action === 'Started'));
  const own = await SalesQuery.create({ buyerName: 'Team buyer', submittedBy: teammate._id });
  const list = async params => (await (await fetch(base + '/team?' + params)).json()).data;
  const first = await list('scope=all&page=1&limit=3');
  const second = await list('scope=all&page=2&limit=3');
  assert.equal(first.total, 6);
  const rows = [...first.queries, ...second.queries];
  assert.equal(new Set(rows.map(row => row._id)).size, 6);
  assert.ok(rows.some(row => row._id === String(record._id)));
  const other = rows.find(row => row.submittedBy?._id === String(owner._id));
  assert.ok(other);
  assert.deepEqual((await list('mine=true')).queries.map(row => row._id), [String(own._id)]);
  const edit = await fetch(base + '/team/' + other._id, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ buyerName: 'Changed' }),
  });
  assert.equal(edit.status, 404);
});
