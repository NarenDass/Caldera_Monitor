const mongoose = require('mongoose');

const operationSchema = new mongoose.Schema({
  operationId: { type: String, index: true },
  name: String,
  adversaryId: String,
  groups: [String],
  status: String,
  startTime: Date,
  endTime: Date,
  techniques: [String],
  calderaResponse: mongoose.Schema.Types.Mixed,
}, { timestamps: true });

module.exports = mongoose.model('Operation', operationSchema);
