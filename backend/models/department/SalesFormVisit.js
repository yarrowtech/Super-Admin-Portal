const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  _id: String,
  project: { type: String, required: true },
  session: { type: String, required: true },
  device: String,
  opened: Date,
  started: Date,
  completed: Date,
}, { versionKey: false });
schema.index({ project: 1, opened: -1 });
schema.index({ opened: -1 });

module.exports = mongoose.models.SalesFormVisit || mongoose.model('SalesFormVisit', schema);
