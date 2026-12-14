const express = require('express');
const { protect } = require('../middleware/auth.middleware');
const { checkWorkspaceRole } = require('../middleware/rbac.middleware');
const {
  createWorkspace,
  getWorkspaces,
  addMember,
} = require('../controllers/workspace.controller');
const { getWorkspaceLogs } = require('../controllers/task.controller');
const taskRoutes = require('./task.routes');

const router = express.Router();

router.post('/', protect, createWorkspace);
router.get('/', protect, getWorkspaces);
router.post('/:workspaceId/members', protect, checkWorkspaceRole(['ADMIN']), addMember);
router.get('/:workspaceId/logs', protect, checkWorkspaceRole(['ADMIN', 'MEMBER']), getWorkspaceLogs);

router.use('/:workspaceId/tasks', taskRoutes);

module.exports = router;
