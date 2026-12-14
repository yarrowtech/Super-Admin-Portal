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
  for (const [projectCode, categoryId, label] of [['ERMS', 'vendor', 'Vendor'], ['EEC', 'store-owner', 'Store Owner']]) {
    const create = async (other = false) => (await fetch(base + '/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectCode, categoryId: other ? 'retailer' : categoryId, teammate: other }),
    })).json();
    const results = await Promise.all(Array.from({ length: 6 }, () => create()));
    const key = results[0].data.key;
    assert.match(key, /^[A-Za-z0-9_-]{8}$/);
    assert.ok(results.every(result => result.data.key === key));
    assert.equal(keys.has(key), false);
    keys.add(key);
    assert.deepEqual((await create(true)).data, { key, categoryId, categoryLabel: label });
    assert.equal((await create()).data.key, key);
    const url = base + '/forms/' + key;
    const { data } = await (await fetch(url)).json();
    assert.equal(data.project.code, projectCode);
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
});
