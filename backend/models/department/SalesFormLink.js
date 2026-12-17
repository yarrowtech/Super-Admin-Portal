const mongoose = require('mongoose');

/**
 * A public questionnaire link.
 *
 * The `_id` used to be the bare project code, which capped every product at one
 * shared form. EFNBMMS needs one per buyer category (Vendor and Restaurant ask
 * different things), so the identity is now `PROJECT:category` — e.g.
 * `EFNBMMS:restaurant`.
 *
 * Records created under the old scheme keep their bare-code `_id` and their
 * original `key`, so links already sent to customers still resolve. `codeOf`
 * and `categoryOf` read either shape.
 */
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  key: { type: String, required: true, unique: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Denormalised so a legacy bare-code _id can still be filtered by project.
  // Not `required`: records written before this field existed must stay
  // loadable and savable, and `codeOf` recovers the value from `_id` anyway.
  projectCode: { type: String, index: true },
  categoryId: { type: String, required: true },
}, { timestamps: true });

/** The project code behind an `_id` of either shape. */
schema.statics.codeOf = id => String(id || '').split(':')[0];

/** Composite id for a project + category pair. */
schema.statics.idFor = (projectCode, categoryId) => `${projectCode}:${categoryId}`;

/**
 * Find or create the link for one project + category.
 *
 * A legacy record for this project whose category already matches is reused
 * rather than duplicated, so an existing shared link keeps its URL instead of
 * being replaced by a second link to the same questionnaire.
 */
schema.statics.forProject = async function (projectCode, owner, categoryId, key) {
  const legacy = await this.findOne({ _id: projectCode, categoryId });
  if (legacy) return legacy;

  const _id = this.idFor(projectCode, categoryId);
  try {
    return await this.findOneAndUpdate(
      { _id },
      { $setOnInsert: { owner, categoryId, key, projectCode } },
      { upsert: true, new: true, timestamps: false },
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
    // Lost an upsert race, or `key` collided: return whichever record won.
    const existing = await this.findById(_id) || await this.findOne({ key });
    if (!existing) throw err;
    return existing;
  }
};

module.exports = mongoose.models.SalesProjectLink || mongoose.model('SalesProjectLink', schema);
