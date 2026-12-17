/**
 * Normalise every sales form link to the consistent `PROJECT:category` id and
 * `<product-slug>-<category>` public key.
 *
 * Links created before a product could carry several questionnaires used the
 * bare project code as their id and an arbitrary key (a project slug, or a
 * random string). This rewrites them in place, so the admin screen lists one
 * unique, predictable URL per product + buyer category.
 *
 * The old URLs are deliberately NOT preserved: they stop resolving once this
 * runs. Submissions already received are untouched — they reference the project,
 * not the link.
 *
 * Run with:  node scripts/migrateFormLinkKeys.js [--dry]
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Link = require('../models/department/SalesFormLink');

const products = new Map(Object.entries({
  YARROWTECH: 'YARROWTECH', MATEBID: 'MATEBID', EEC: 'EdifyEight', EHC: 'EHC',
  BETTERPASS: 'Better Pass', EFNBMMS: 'EFNBMMS', ESPORTSM: 'ESPORTSM',
  ERMS: 'ERMS', EEC_B2B: 'EEC-B2B', SMARTFARMING: 'SMARTFARMING',
}));
const projectSlug = code => products.get(code).toLowerCase().replace(/\s+/g, '-');

(async () => {
  const dry = process.argv.includes('--dry');
  await mongoose.connect(process.env.MONGO_URI);
  const links = await Link.find({}).lean();
  let changed = 0;

  for (const link of links) {
    const code = link.projectCode || String(link._id).split(':')[0];
    if (!products.has(code)) {
      console.log(`skip   ${link._id} — unknown project "${code}"`);
      continue;
    }
    const id = `${code}:${link.categoryId}`;
    const key = `${projectSlug(code)}-${link.categoryId}`;
    if (link._id === id && link.key === key && link.projectCode === code) continue;

    console.log(`${dry ? 'would ' : ''}fix    ${link._id} (/f/${link.key})  ->  ${id} (/f/${key})`);
    if (dry) { changed += 1; continue; }

    // `_id` is immutable, so a rename is an insert plus a delete. Done in that
    // order and only on success, so a failure never loses the link.
    if (link._id === id) {
      await Link.updateOne({ _id: id }, { $set: { key, projectCode: code } });
    } else {
      await Link.create({ ...link, _id: id, key, projectCode: code });
      await Link.deleteOne({ _id: link._id });
    }
    changed += 1;
  }

  console.log(`\n${dry ? 'Would update' : 'Updated'} ${changed} of ${links.length} link(s).`);
  await mongoose.disconnect();
})().catch((err) => { console.error(err); process.exit(1); });
