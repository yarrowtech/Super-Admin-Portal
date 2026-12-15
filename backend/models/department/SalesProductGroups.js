const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  _id: String,
  groups: [{ _id: false, label: { type: String, required: true }, subcategories: [String] }],
});
module.exports = mongoose.models.SalesProductGroups || mongoose.model('SalesProductGroups', schema);
