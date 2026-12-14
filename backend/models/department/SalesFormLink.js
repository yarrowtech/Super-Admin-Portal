const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  // MongoDB's unique primary key enforces one shared link per project.
  _id: { type: String, required: true },
  key: { type: String, required: true, unique: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  categoryId: { type: String, required: true },
}, { timestamps: true });

schema.statics.forProject = async function (projectCode, owner, categoryId, key) {
  try {
    return await this.findOneAndUpdate(
      { _id: projectCode },
      { $setOnInsert: { owner, categoryId, key } },
      { upsert: true, new: true, timestamps: false },
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
    const existing = await this.findById(projectCode);
    if (!existing) throw err;
    return existing;
  }
};

module.exports = mongoose.models.SalesProjectLink || mongoose.model('SalesProjectLink', schema);
