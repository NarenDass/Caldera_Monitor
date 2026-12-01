const path = require('path');

const BACKEND_ROOT = path.resolve(__dirname, '..');

function resolveConfiguredDir(envVal, fallbackRel) {
  const target = envVal || fallbackRel;
  return path.isAbsolute(target) ? path.resolve(target) : path.resolve(BACKEND_ROOT, target);
}

const LOG_BASE = resolveConfiguredDir(process.env.LOG_BASE_PATH, './logs');
const DATASET_BASE = resolveConfiguredDir(process.env.DATASET_BASE_PATH, './datasets');

function guardPath(requestedPath, baseDir = LOG_BASE) {
  const base = path.resolve(baseDir);
  const resolved = path.resolve(base, requestedPath);
  if (!resolved.toLowerCase().startsWith(base.toLowerCase())) {
    throw new Error('Path traversal detected');
  }
  return resolved;
}

module.exports = { guardPath, LOG_BASE, DATASET_BASE, BACKEND_ROOT };
