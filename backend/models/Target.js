const mongoose = require('mongoose');

const targetSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  hostname: { type: String, required: true, unique: true, index: true, trim: true },
  ip: { type: String, default: '127.0.0.1' },
  container: { type: String, index: true, default: '' },
  group: { type: String, default: 'default', index: true },
  os: { type: String, enum: ['Ubuntu VM', 'Windows VM'], default: 'Ubuntu VM' },
  platform: { type: String, default: 'linux' },
  connectionType: {
    type: String,
    enum: ['ssh', 'syslog_listener', 'caldera_agent', 'manual'],
    default: 'ssh',
  },
  sshConfig: {
    port: { type: Number, default: 22 },
    username: { type: String, default: 'root' },
    authType: { type: String, enum: ['password', 'key', 'none'], default: 'none' },
    keyOrPassword: { type: String, default: '' },
  },
  logConfig: {
    source: { type: String, default: 'syslog' },
    path: { type: String, default: '/var/log/syslog' },
    autoSync: { type: Boolean, default: true },
  },
  status: {
    type: String,
    enum: ['online', 'offline', 'degraded'],
    default: 'online',
  },
  statusMessage: { type: String, default: '' },
  calderaPaw: { type: String, default: '' },
  trusted: { type: Boolean, default: false },
  lastSeen: { type: Date, default: Date.now },
  notes: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Target', targetSchema);
