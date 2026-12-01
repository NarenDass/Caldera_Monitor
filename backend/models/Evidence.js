const mongoose = require('mongoose');

const evidenceSchema = new mongoose.Schema({
  techniqueId: { type: String, index: true },
  hostname: String,
  operationId: { type: String, index: true },
  filePath: String,
  type: String,
  timestamp: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model('Evidence', evidenceSchema);
