const mongoose = require('mongoose');

const operationSchema = new mongoose.Schema({
  operationId: { type: String, index: true },
  name: String,
  adversaryId: String,
  adversaryName: String,
  groups: [String],
  status: String,
  startTime: Date,
  endTime: Date,
  techniques: [String],
  calderaResponse: mongoose.Schema.Types.Mixed,
  datasetPath: String,
  datasetSavedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('Operation', operationSchema);
