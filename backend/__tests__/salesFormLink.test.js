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
  const owner = { _id: new mongoose.Types.ObjectId(), isActive: true, role: 'media_sales', department: 'media' };
  await User.collection.insertOne(owner);
  const teammate = { ...owner, _id: new mongoose.Types.ObjectId() };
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
  for (const [projectCode, categoryId, label, slug] of [
    ['ERMS', 'vendor', 'Vendor', 'erms'],
    ['EEC', 'store-owner', 'Store Owner', 'edifyeight'],
    ['BETTERPASS', 'vendor', 'Vendor', 'better-pass'],
  ]) {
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
    assert.deepEqual((await create(true)).data, { key, categoryId, categoryLabel: label });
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
    assert.deepEqual(events.shift(), ['sales:reports', 'sales:changed']);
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
    try {
      const failed = await fetch(url, { method: 'POST', body });
      assert.equal(failed.status, 500);
      assert.equal((await failed.json()).success, false);
      assert.equal(events.length, 0);
      assert.equal(await SalesQuery.countDocuments({ 'project.code': projectCode }), 1);
    } finally {
      fail.mock.restore();
    }
  }
  const links = require('../models/department/SalesFormLink');
  const manage = (method, path, body) => fetch(base + '/manage/' + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const readForm = async () => (await (await fetch(base + '/forms/erms')).json()).data;
  const SalesQuestion = require('../models/department/SalesQuestion');
  await SalesQuestion.create({ projectCode: 'ERMS', formType: 'generic', question: 'What is your average monthly sales turnover?' });
  const initial = await readForm();
  assert.ok(initial.questions.every(q => !q.question.includes('sales turnover')));
  const editor = (await (await manage('GET', 'questions?projectCode=ERMS')).json()).data;
  assert.equal(editor.canEdit, true);
  assert.equal(editor.questions.length, initial.questions.length);
  const catalog = { groups: [{ label: 'Footwear', subcategories: ['Sneakers', 'Others'] }] };
  assert.equal((await manage('PUT', 'product-groups?other=1', catalog)).status, 403);
  assert.equal((await manage('PUT', 'product-groups', catalog)).status, 200);
  assert.deepEqual((await readForm()).productGroups, [{ label: 'Footwear', subcategories: ['Sneakers'] }]);
  assert.equal((await manage('PUT', 'product-groups', { groups: [] })).status, 200);
  assert.deepEqual((await readForm()).productGroups, []);
  const questionPath = 'questions/' + initial.questions[0]._id;
  const change = { question: 'What is your preferred delivery window?', options: ['Morning', 'Evening'] };
  assert.equal((await manage('PUT', questionPath + '?other=1', change)).status, 403);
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
  assert.equal((await manage('PUT', 'forms/ERMS?other=1', { categoryId: 'retailer' })).status, 403);
  assert.equal((await manage('PUT', 'forms/ERMS', { categoryId: 'retailer' })).status, 200);
  assert.equal((await readForm()).categoryId, 'retailer');
  assert.equal((await readForm()).key, 'erms');
  for (const other of [false, true]) {
    const result = await manage('GET', 'report?project=ERMS' + (other ? '&other=1' : ''));
    assert.equal((await result.json()).data.forms[0].canEdit, !other);
  }
  await links.updateOne({ _id: 'ERMS' }, { $set: { key: 'aB3kP9xQ' } });
  for (const path of ['aB3kP9xQ', 'erms']) {
    const { data } = await (await fetch(base + '/forms/' + path)).json();
    assert.equal(data.key, 'erms');
  }
  await User.collection.updateOne({ _id: owner._id }, { $set: { isActive: false } });
  const url = base + '/forms/erms';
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
  assert.equal(report.forms.length, 1);
  const form = report.forms[0];
  assert.deepEqual([form.views, form.starts, form.completions, form.total, form.shared], [2, 1, 1, 3, 3]);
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
