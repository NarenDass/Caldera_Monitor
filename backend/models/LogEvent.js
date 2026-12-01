const mongoose = require('mongoose');

const logEventSchema = new mongoose.Schema({
  timestamp: { type: Date, default: Date.now, index: true },
  hostname: { type: String, index: true },
  container: { type: String, index: true },
  operating_system: String,
  category: String,
  severity: {
    type: String,
    enum: ['info', 'warning', 'error', 'critical', 'debug'],
  },
  source: String,
  techniqueId: { type: String, index: true },
  operationId: String,
  message: String,
  raw_log_reference: String,
}, { timestamps: false });

logEventSchema.index({ severity: 1 });

module.exports = mongoose.model('LogEvent', logEventSchema);
