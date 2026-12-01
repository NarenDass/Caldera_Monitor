require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const Target = require('./models/Target');
const LogEvent = require('./models/LogEvent');
const Execution = require('./models/Execution');
const Operation = require('./models/Operation');
const Technique = require('./models/Technique');

async function cleanApp() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('[1/4] Connected to MongoDB');

  // 1. Delete all LogEvents
  const logDel = await LogEvent.deleteMany({});
  console.log(`[2/4] Cleared LogEvents: ${logDel.deletedCount} records deleted`);

  // Clear executions & operations
  await Execution.deleteMany({});
  await Operation.deleteMany({});
  console.log('[2/4] Cleared Executions & Operations');

  // 2. Clear old targets and initialize with active CALDERA agents
  await Target.deleteMany({});
  const calderaTargets = [
    {
      name: 'Ubuntu VM',
      hostname: 'ubuntu',
      ip: '192.168.100.4',
      container: '',
      group: 'red',
      os: 'Ubuntu VM',
      platform: 'linux',
      connectionType: 'caldera_agent',
      calderaPaw: 'aqvsgs',
      logConfig: { path: '/var/log/syslog', source: 'syslog', autoSync: true },
      status: 'online',
      statusMessage: 'CALDERA Agent active (paw: aqvsgs)',
      trusted: true,
      lastSeen: new Date(),
    },
    {
      name: 'Windows 11 VM',
      hostname: 'Windows11',
      ip: '192.168.100.3',
      container: '',
      group: 'red',
      os: 'Windows VM',
      platform: 'windows',
      connectionType: 'caldera_agent',
      calderaPaw: 'fiiiyq',
      logConfig: { path: 'EventLog:Security', source: 'syslog', autoSync: true },
      status: 'online',
      statusMessage: 'CALDERA Agent active (paw: fiiiyq)',
      trusted: true,
      lastSeen: new Date(),
    },
  ];
  await Target.insertMany(calderaTargets);
  console.log('[3/4] Fresh CALDERA Targets initialized: Ubuntu VM (ubuntu) and Windows 11 VM (Windows11)');

  // 3. Reset MITRE ATT&CK techniques targets
  await Technique.updateMany(
    {},
    {
      $set: {
        targets: [
          { hostname: 'ubuntu', container: '', status: 'not_started' },
          { hostname: 'Windows11', container: '', status: 'not_started' },
        ]
      }
    }
  );
  console.log('[3/4] MITRE ATT&CK techniques targets reset to fresh state');

  // 4. Clean logs directory
  const logsDir = path.resolve(__dirname, '../logs');
  if (fs.existsSync(logsDir)) {
    fs.rmSync(logsDir, { recursive: true, force: true });
  }
  fs.mkdirSync(path.join(logsDir, 'Linux', 'ubuntu', 'system'), { recursive: true });
  fs.mkdirSync(path.join(logsDir, 'Windows', 'Windows11', 'system'), { recursive: true });
  fs.mkdirSync(path.join(logsDir, 'attack-evidence'), { recursive: true });
  console.log(`[4/4] Logs directory cleared and fresh structure created at: ${logsDir}`);

  console.log('=== APPLICATION IS NOW COMPLETELY FRESH ===');
  process.exit(0);
}

cleanApp().catch(err => {
  console.error('Error during cleanup:', err);
  process.exit(1);
});
