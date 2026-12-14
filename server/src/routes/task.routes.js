const express = require('express');
const { protect } = require('../middleware/auth.middleware');
const { checkWorkspaceRole } = require('../middleware/rbac.middleware');
const {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
} = require('../controllers/task.controller');

const router = express.Router({ mergeParams: true });

router.get('/', protect, checkWorkspaceRole(['ADMIN', 'MEMBER']), getTasks);
router.post('/', protect, checkWorkspaceRole(['ADMIN', 'MEMBER']), createTask);
router.patch('/:taskId', protect, checkWorkspaceRole(['ADMIN', 'MEMBER']), updateTask);
router.delete('/:taskId', protect, checkWorkspaceRole(['ADMIN']), deleteTask);

module.exports = router;
