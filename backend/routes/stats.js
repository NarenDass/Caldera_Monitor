const express = require('express');
const router = express.Router();
const Technique = require('../models/Technique');
const Target = require('../models/Target');
const { getTacticRank } = require('../utils/tactics');

// GET /api/stats
router.get('/', async (req, res) => {
  try {
    const techniques = await Technique.find();
    const totalTechniques = techniques.length;

    const dbHostnames = await Target.find().distinct('hostname');
    const hostnames = dbHostnames.length > 0
      ? dbHostnames
      : ['ubuntu', 'Windows11'];

    // Overall metrics across targets
    let totalSuccessful = 0;
    const totalPotential = totalTechniques * hostnames.length;

    // Coverage per target
    const coveredByTarget = {};
    const byTarget = [];

    for (const hostname of hostnames) {
      let covered = 0;
      let successful = 0;
      for (const tech of techniques) {
        const target = tech.targets?.find((t) => t.hostname === hostname);
        if (target) {
          if (['successful', 'failed'].includes(target.status)) covered++;
          if (target.status === 'successful') {
            successful++;
            totalSuccessful++;
          }
        }
      }
      coveredByTarget[hostname] = {
        covered,
        successful,
        total: totalTechniques,
        percentage: totalTechniques > 0 ? Math.round((successful / totalTechniques) * 100) : 0,
      };
      byTarget.push({
        hostname,
        successful,
        covered,
        total: totalTechniques,
      });
    }

    // Coverage per tactic
    const tacticMap = {};
    for (const tech of techniques) {
      const tacticName = tech.tacticName || 'Unknown';
      const tacticId = tech.tacticId || 'Unknown';
      if (!tacticMap[tacticId]) {
        tacticMap[tacticId] = {
          tacticId,
          tacticName,
          total: 0,
          covered: 0,
          successful: 0,
        };
      }
      tacticMap[tacticId].total++;

      const hasRun = tech.targets?.some((t) => ['successful', 'failed'].includes(t.status));
      if (hasRun) tacticMap[tacticId].covered++;

      const isSuccess = tech.targets?.some((t) => t.status === 'successful');
      if (isSuccess) tacticMap[tacticId].successful++;
    }

    const orderedTactics = Object.values(tacticMap).sort(
      (a, b) => getTacticRank(a.tacticId) - getTacticRank(b.tacticId)
    );

    const tacticCoverage = orderedTactics.map((data) => ({
      tactic: data.tacticName,
      tacticId: data.tacticId,
      total: data.total,
      covered: data.covered,
      successful: data.successful,
      percentage: data.total > 0 ? Math.round((data.successful / data.total) * 100) : 0,
    }));

    const byTactic = orderedTactics.map((data) => ({
      name: data.tacticName,
      tacticName: data.tacticName,
      tacticId: data.tacticId,
      id: data.tacticId,
      total: data.total,
      successful: data.successful,
      pct: data.total > 0 ? Math.round((data.successful / data.total) * 100) : 0,
    }));

    // Overall percentage
    const totalCovered = techniques.filter((t) =>
      t.targets?.some((x) => ['successful', 'failed'].includes(x.status))
    ).length;
    const totalSuccessfulTechniques = techniques.filter((t) =>
      t.targets?.some((x) => x.status === 'successful')
    ).length;

    const overallPercentage = totalTechniques > 0 ? Math.round((totalSuccessfulTechniques / totalTechniques) * 100) : 0;

    res.json({
      totalTechniques,
      overall: {
        total: totalTechniques,
        successful: totalSuccessfulTechniques,
        totalPotential,
        totalSuccessfulSlots: totalSuccessful,
        percentage: overallPercentage,
      },
      byTarget,
      byTactic,
      coveredByTarget,
      tacticCoverage,
      overallPercentage,
      totalCovered,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
