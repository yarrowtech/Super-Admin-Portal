'use strict';
/**
 * Backfill `category` on CRM clients imported before the field existed.
 *
 * The lead workbooks carried the business type only in their filename, which
 * the import copied into the first line of `notes`. That is the sole evidence
 * on the record of what kind of business it is, so the classification is driven
 * from it rather than guessed from the name.
 *
 * Only records with no category are touched, so a hand-classified row is never
 * overwritten and the script is safe to run twice.
 *
 * Usage:
 *   node scripts/backfillCRMClientCategory.js            # report only
 *   node scripts/backfillCRMClientCategory.js --apply    # write
 */
require('dotenv').config();
const mongoose = require('mongoose');
const CRMClient = require('../models/crm/CRMClient');

const APPLY = process.argv.includes('--apply');

// Matched against the record's notes/source. Ordered: the first hit wins.
const RULES = [
  { category: 'restaurant', test: /restaurant|restuarent|restuarant|\bcafe\b|\bfnb\b|f&b|\bdiner\b|\beatery\b|\bkitchen\b|\bbistro\b/i },
  { category: 'vendor',     test: /\bvendor\b|\bsupplier\b|\bdistributor\b|\bwholesal/i },
];

const classify = (client) => {
  // The workbook/sheet line the import wrote, plus the source label. The rest
  // of the notes is per-row scoring detail and would produce false matches.
  const evidence = [
    String(client.notes || '').split('\n')[0],
    client.source || '',
  ].join(' ');
  return RULES.find(r => r.test.test(evidence))?.category || null;
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const pending = await CRMClient.find({
    isActive: true,
    category: { $in: [null, ''] },
  }).select('_id name notes source').lean();

  const buckets = { restaurant: [], vendor: [], unmatched: [] };
  for (const client of pending) {
    const category = classify(client);
    buckets[category || 'unmatched'].push(client._id);
  }

  console.log(`Candidates (no category yet): ${pending.length}`);
  console.log(`  → restaurant: ${buckets.restaurant.length}`);
  console.log(`  → vendor:     ${buckets.vendor.length}`);
  console.log(`  → no match:   ${buckets.unmatched.length} (left blank, shown as "Unclassified")`);

  if (!APPLY) {
    console.log('\nDry run. Re-run with --apply to write these values.');
    await mongoose.disconnect();
    return;
  }

  for (const category of ['restaurant', 'vendor']) {
    if (!buckets[category].length) continue;
    const res = await CRMClient.updateMany(
      { _id: { $in: buckets[category] } },
      { $set: { category } },
    );
    console.log(`Updated ${res.modifiedCount} → ${category}`);
  }

  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
