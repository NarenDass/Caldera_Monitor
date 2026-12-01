const { body, param, query } = require('express-validator');

const validateCreateOperation = [
  body('name').notEmpty().withMessage('Operation name is required').isString().trim(),
  body('adversaryId').notEmpty().withMessage('adversaryId is required').isString(),
  body('groups').isArray({ min: 1 }).withMessage('groups must be a non-empty array'),
  body('groups.*').isString().trim().notEmpty().withMessage('Each group must be a non-empty string'),
  body('techniques').optional().isArray(),
];

const validateUpdateTargetStatus = [
  param('id').notEmpty().withMessage('techniqueId param is required'),
  param('hostname').notEmpty().withMessage('hostname param is required'),
  body('status')
    .isIn(['not_started', 'planned', 'running', 'successful', 'failed', 'not_applicable'])
    .withMessage('Invalid status value'),
];

module.exports = { validateCreateOperation, validateUpdateTargetStatus };
