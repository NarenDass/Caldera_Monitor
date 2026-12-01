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
    default: 'info',
  },
  source: String,

  // Dataset & Attack-to-Log Attribution fields
  label: {
    type: String,
    enum: ['normal', 'attack', 'background', 'unclassified'],
    default: 'unclassified',
    index: true,
  },
  sessionId: { type: String, index: true },
  operationId: { type: String, index: true },
  linkId: { type: String, index: true },
  tactic: { type: String, index: true },
  techniqueId: { type: String, index: true },
  techniqueName: String,
  abilityId: String,
  abilityName: String,
  attackCommand: String,

  // Process & OS Telemetry fields (for Sysmon / WinEvent / auditd / syslog)
  eventId: String,
  pid: { type: Number, index: true },
  ppid: { type: Number, index: true },
  processName: String,
  parentProcessName: String,
  processGuid: { type: String, index: true },
  parentProcessGuid: { type: String, index: true },
  commandLine: String,
  user: String,

  message: String,
  raw_log_reference: String,
  raw: mongoose.Schema.Types.Mixed,
}, { timestamps: false });

logEventSchema.index({ severity: 1 });
logEventSchema.index({ operationId: 1, label: 1, timestamp: 1 });
logEventSchema.index({ hostname: 1, timestamp: -1 });

module.exports = mongoose.model('LogEvent', logEventSchema);
