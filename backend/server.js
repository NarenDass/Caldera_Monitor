require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');

const { connectDB } = require('./config/db');
const auth = require('./middleware/auth');
const socketHandler = require('./socket/socketHandler');
const { startStreaming } = require('./services/logStreamer');
const { watchLogFiles, ingestExistingLogFiles, syncContainerSyslogs } = require('./services/logCollector');
const { startSyslogListener } = require('./services/syslogListener');
const { setIo } = require('./services/attackCorrelator');
const { setIo: setIngestorIo } = require('./services/logIngestor');

const agentsRouter = require('./routes/agents');
const targetsRouter = require('./routes/targets');
const techniquesRouter = require('./routes/techniques');
const operationsRouter = require('./routes/operations');
const logsRouter = require('./routes/logs');
const evidenceRouter = require('./routes/evidence');
const statsRouter = require('./routes/stats');
const datasetRouter = require('./routes/dataset');

const Technique = require('./models/Technique');
const Target = require('./models/Target');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

// Middleware
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(morgan('dev'));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Health check (no auth needed)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

// Auth middleware for all /api routes
app.use('/api', auth);

// Routes
app.use('/api/agents', agentsRouter);
app.use('/api/targets', targetsRouter);
app.use('/api/techniques', techniquesRouter);
app.use('/api/operations', operationsRouter);
app.use('/api/logs', logsRouter);
app.use('/api/evidence', evidenceRouter);
app.use('/api/stats', statsRouter);
app.use('/api/dataset', datasetRouter);

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[server] Error:', err.message);
  res.status(500).json({ error: err.message });
});

// Socket.IO
socketHandler(io);
setIo(io);
setIngestorIo(io);

// Seed & sync full 15-tactic Enterprise matrix from JSON (supports multi-tactic techniques via tacticId+techniqueId)
async function seedTechniques() {
  const dataPath = path.join(__dirname, 'data', 'attack_techniques.json');
  if (!fs.existsSync(dataPath)) {
    console.warn('[seed] attack_techniques.json not found, skipping');
    return;
  }

  // Drop legacy single-field unique index on techniqueId so multi-tactic techniques can coexist
  await Technique.collection.dropIndex('techniqueId_1').catch(() => {});
  await Technique.syncIndexes().catch(() => {});

  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const DEFAULT_TARGETS = [
    { hostname: 'ubuntu', name: 'Ubuntu VM', container: '' },
    { hostname: 'Windows11', name: 'Windows 11 VM', container: '' },
  ];

  // Preserve any existing target progress per techniqueId before syncing matrix positions
  const existingDocs = await Technique.find().lean();
  const savedTargetsByTech = new Map();
  for (const doc of existingDocs) {
    if (doc.targets && doc.targets.length > 0 && !savedTargetsByTech.has(doc.techniqueId)) {
      const hasProgress = doc.targets.some((t) => t.status && t.status !== 'not_started');
      if (hasProgress) savedTargetsByTech.set(doc.techniqueId, doc.targets);
    }
  }

  const validPairs = new Set();
  let inserted = 0;
  let updated = 0;

  for (const tactic of (data.tactics || [])) {
    for (let idx = 0; idx < (tactic.techniques || []).length; idx++) {
      const tech = tactic.techniques[idx];
      const matrixOrder = tech.order !== undefined ? tech.order : idx;
      validPairs.add(`${tactic.id}::${tech.id}`);

      try {
        const subTechniques = (tech.sub_techniques || []).map((s) => ({
          id: s.id, name: s.name, description: s.description || '',
        }));

        const existing = await Technique.findOne({ tacticId: tactic.id, techniqueId: tech.id });
        if (!existing) {
          const initialTargets = savedTargetsByTech.get(tech.id) || DEFAULT_TARGETS.map((t) => ({ ...t, status: 'not_started' }));
          await Technique.create({
            techniqueId: tech.id,
            tacticId: tactic.id,
            tacticName: tactic.name,
            matrixOrder,
            name: tech.name,
            description: tech.description,
            platforms: tech.platforms || [],
            subTechniques,
            targets: initialTargets,
          });
          inserted++;
        } else {
          await Technique.updateOne(
            { _id: existing._id },
            {
              $set: {
                tacticName: tactic.name,
                matrixOrder,
                name: tech.name,
                description: tech.description,
                platforms: tech.platforms || [],
                subTechniques,
              },
            }
          );
          updated++;
        }
      } catch (e) {
        if (e.code !== 11000) console.error('[seed] Error syncing', tactic.id, tech.id, e.message);
      }
    }
  }

  // Remove stale tactic+technique documents no longer present in the matrix
  const staleIds = existingDocs
    .filter((d) => !validPairs.has(`${d.tacticId}::${d.techniqueId}`))
    .map((d) => d._id);
  if (staleIds.length > 0) {
    await Technique.deleteMany({ _id: { $in: staleIds } });
  }

  console.log(`[seed] Matrix sync complete (inserted: ${inserted}, updated: ${updated}, pruned: ${staleIds.length})`);
}

// Register default targets from active CALDERA agents
async function registerDefaultTargets() {
  const targets = [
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
    },
  ];

  for (const t of targets) {
    await Target.findOneAndUpdate(
      { hostname: t.hostname },
      { ...t, lastSeen: new Date() },
      { upsert: true, new: true }
    );
  }
  console.log('[seed] Default targets registered from CALDERA agents (Ubuntu VM, Windows 11 VM)');
}

const PORT = process.env.PORT || 3001;

async function start() {
  await connectDB();
  await seedTechniques();
  await registerDefaultTargets();
  try {
    // Only attempt container sync if needed, silently ignore if Docker is not in use
    await syncContainerSyslogs();
  } catch (e) {}
  await ingestExistingLogFiles();

  server.listen(PORT, () => {
    console.log(`[server] Backend running on http://localhost:${PORT}`);
    console.log(`[server] CALDERA: ${process.env.CALDERA_URL}`);
    console.log(`[server] MongoDB: ${process.env.MONGODB_URI}`);
  });

  // Start log streaming (Docker) — gracefully handle Docker offline
  try {
    startStreaming(io);
    console.log('[server] Log streaming started');
  } catch (e) {
    console.warn('[server] Log streaming unavailable:', e.message);
  }

  // Start file watcher for centralized log directory
  try {
    watchLogFiles(io);
    console.log('[server] Centralized log file watcher started');
  } catch (e) {
    console.warn('[server] File watcher failed to start:', e.message);
  }

  // Start UDP Syslog listener for any victim machines pushing syslogs
  try {
    startSyslogListener(io, parseInt(process.env.SYSLOG_PORT || '1514', 10));
  } catch (e) {
    console.warn('[server] Syslog listener failed to start:', e.message);
  }
}

start().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});

module.exports = app;
