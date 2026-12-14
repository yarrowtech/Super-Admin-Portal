const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');

const schema = new mongoose.Schema({
  key: { type: String, default: () => randomUUID(), unique: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  projectCode: { type: String, required: true },
  categoryId: { type: String, required: true },
}, { timestamps: true });

schema.index({ owner: 1, projectCode: 1, categoryId: 1 }, { unique: true });
module.exports = mongoose.models.SalesFormLink || mongoose.model('SalesFormLink', schema);
