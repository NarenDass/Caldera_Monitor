const express = require('express');
const router = express.Router();
const calderaService = require('../services/calderaService');
const Target = require('../models/Target');

const FALLBACK_ADVERSARIES = [
  { adversary_id: 'adv-recon-01', name: 'Discovery & Reconnaissance Profile', description: 'Network scanning, host enumeration, and service discovery' },
  { adversary_id: 'adv-privesc-02', name: 'Privilege Escalation & Defense Evasion', description: 'Sudo exploitation, process injection, and disabling logging' },
  { adversary_id: 'adv-lateral-03', name: 'Lateral Movement & Persistence', description: 'SSH hijacking, cron jobs, and internal pivoting' },
  { adversary_id: 'adv-exfil-04', name: 'Collection & Exfiltration Simulation', description: 'Data staging, archive creation, and C2 exfiltration' },
];

// GET /api/agents
router.get('/', async (req, res) => {
  try {
    const agents = await calderaService.getAgents();

    if (!agents.error && Array.isArray(agents)) {
      // Sync agents to Target model
      for (const agent of agents) {
        const paw = agent.paw;
        const hostname = agent.host;
        const group = agent.group;

        if (hostname) {
          const isWin = (agent.platform || '').toLowerCase().includes('win') || (hostname || '').toLowerCase().includes('win');
          const defaultName = isWin ? 'Windows 11 VM' : 'Ubuntu VM';
          const defaultOs = isWin ? 'Windows VM' : 'Ubuntu VM';
          const defaultPlatform = isWin ? 'windows' : 'linux';
          const defaultIp = (agent.host_ip_addrs && agent.host_ip_addrs[0]) || '127.0.0.1';
          const defaultStatus = agent.status === 'dead' ? 'offline' : 'online';

          await Target.findOneAndUpdate(
            { hostname },
            {
              $set: {
                hostname,
                name: defaultName,
                ip: defaultIp,
                calderaPaw: paw,
                group: group || 'red',
                os: defaultOs,
                platform: defaultPlatform,
                connectionType: 'caldera_agent',
                status: defaultStatus,
                logConfig: {
                  path: isWin ? 'EventLog:Security' : '/var/log/syslog',
                  source: 'syslog',
                  autoSync: true,
                },
                trusted: agent.trusted !== false,
                lastSeen: new Date(),
              }
            },
            { upsert: true, new: true }
          );
        }
      }
    }

    // Return agents alongside DB targets
    const targets = await Target.find();
    const agentList = (!agents.error && Array.isArray(agents)) ? agents : [];

    res.json({
      agents: agentList,
      calderaAgents: agentList,
      calderaStatus: agents.error ? 'offline' : 'online',
      calderaError: agents.error || null,
      targets,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/agents/adversaries
router.get('/adversaries', async (req, res) => {
  try {
    const result = await calderaService.getAdversaries();
    let adversaries = [];

    if (!result.error && Array.isArray(result)) {
      adversaries = result;
    } else {
      // Fallback adversaries when CALDERA is offline
      adversaries = FALLBACK_ADVERSARIES;
    }

    res.json({
      calderaStatus: result.error ? 'offline' : 'online',
      adversaries,
    });
  } catch (err) {
    res.json({
      calderaStatus: 'offline',
      adversaries: FALLBACK_ADVERSARIES,
    });
  }
});

// GET /api/agents/abilities
router.get('/abilities', async (req, res) => {
  try {
    const result = await calderaService.getAbilities();
    res.json({
      calderaStatus: result.error ? 'offline' : 'online',
      abilities: Array.isArray(result) ? result : [],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
