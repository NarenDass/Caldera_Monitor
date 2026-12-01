const mongoose = require('mongoose');

const targetStatusSchema = new mongoose.Schema({
  hostname: String,
  container: String,
  status: {
    type: String,
    enum: ['not_started', 'planned', 'running', 'successful', 'failed', 'not_applicable'],
    default: 'not_started',
  },
  operationId: String,
  abilityId: String,
  timestamp: Date,
  result: String,
  evidence: String,
}, { _id: false });

const subTechniqueSchema = new mongoose.Schema({
  id: String,
  name: String,
  description: String,
}, { _id: false });

const techniqueSchema = new mongoose.Schema({
  techniqueId: { type: String, unique: true, index: true },
  tacticId: { type: String, index: true },
  tacticName: String,
  name: String,
  description: String,
  platforms: [String],
  subTechniques: [subTechniqueSchema],
  targets: [targetStatusSchema],
}, { timestamps: true });

module.exports = mongoose.model('Technique', techniqueSchema);
