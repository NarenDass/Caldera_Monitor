const mongoose = require('mongoose');

const monitoringSourceSchema = new mongoose.Schema({
  name: String,
  type: {
    type: String,
    enum: ['docker', 'file', 'windows_event', 'macos', 'caldera'],
  },
  target: String,
  path: String,
  active: { type: Boolean, default: true },
  lastCollected: Date,
}, { timestamps: true });

module.exports = mongoose.model('MonitoringSource', monitoringSourceSchema);
