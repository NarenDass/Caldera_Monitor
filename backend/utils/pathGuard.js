const path = require('path');
const LOG_BASE = process.env.LOG_BASE_PATH || 'N:/Test_Tool/attack-platform/logs';

function guardPath(requestedPath) {
  const base = path.resolve(LOG_BASE);
  const resolved = path.resolve(base, requestedPath);
  if (!resolved.toLowerCase().startsWith(base.toLowerCase())) {
    throw new Error('Path traversal detected');
  }
  return resolved;
}

module.exports = { guardPath, LOG_BASE };
