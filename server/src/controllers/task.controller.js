const mongoose = require('mongoose');
const Task = require('../models/Task');
const AuditLog = require('../models/AuditLog');

const isWorkspaceMember = (workspace, userId) => {
  if (!workspace || !Array.isArray(workspace.members)) {
    return false;
  }
  const targetId = userId.toString();
  return workspace.members.some((entry) => {
    const memberUserId = entry.user && entry.user._id ? entry.user._id : entry.user;
    return memberUserId && memberUserId.toString() === targetId;
  });
};

/**
 * GET /api/workspaces/:workspaceId/tasks
 * Fetch all tasks for the workspace populated with assignee name and email.
 */
const getTasks = async (req, res) => {
  try {
    const filter = { workspace: req.params.workspaceId };

    if (req.query && req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query && req.query.priority) {
      filter.priority = req.query.priority;
    }

    const tasks = await Task.find(filter)
      .populate('assignee', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json(tasks);
  } catch (error) {
    return res.status(500).json({ message: 'Server error fetching tasks' });
  }
};

/**
 * POST /api/workspaces/:workspaceId/tasks
 * Create a task and explicitly record a TASK_CREATED AuditLog entry.
 */
const createTask = async (req, res) => {
  try {
    const { title, description, status, priority, assignee } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Task title is required' });
    }

    let normalizedAssignee = null;
    if (assignee !== undefined && assignee !== null && assignee !== '') {
      if (!mongoose.Types.ObjectId.isValid(assignee)) {
        return res.status(400).json({ message: 'Invalid assignee ID' });
      }
      if (!isWorkspaceMember(req.workspace, assignee)) {
        return res.status(400).json({ message: 'Assignee must be a member of this workspace' });
      }
      normalizedAssignee = assignee;
    }

    const task = await Task.create({
      workspace: req.params.workspaceId,
      title: String(title).trim(),
      description: description ? String(description).trim() : '',
      status: status || 'TODO',
      priority: priority || 'MEDIUM',
      assignee: normalizedAssignee,
      createdBy: req.user._id,
    });

    const updatedFields = ['title', 'status', 'priority'];
    if (task.assignee) {
      updatedFields.push('assignee');
    }

    await AuditLog.create({
      task: task._id,
      workspace: task.workspace,
      actor: req.user._id,
      action: 'TASK_CREATED',
      updatedFields,
      changes: {
        title: task.title,
        status: task.status,
        priority: task.priority,
        assignee: task.assignee,
      },
    });

    await task.populate('assignee', 'name email');
    await task.populate('createdBy', 'name email');

    return res.status(201).json(task);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    return res.status(500).json({ message: 'Server error creating task' });
  }
};

/**
 * PATCH /api/workspaces/:workspaceId/tasks/:taskId
 * Update task fields via Task.findOneAndUpdate(..., { new: true, actorId })
 * so the Mongoose post('findOneAndUpdate') hook records the AuditLog entry.
 */
const updateTask = async (req, res) => {
  try {
    const { workspaceId, taskId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const { status, priority, assignee, title, description } = req.body || {};
    const updates = {};

    if (status !== undefined) {
      updates.status = status;
    }
    if (priority !== undefined) {
      updates.priority = priority;
    }
    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ message: 'Task title cannot be empty' });
      }
      updates.title = String(title).trim();
    }
    if (description !== undefined) {
      updates.description = String(description).trim();
    }
    if (assignee !== undefined) {
      if (assignee === null || assignee === '') {
        updates.assignee = null;
      } else {
        if (!mongoose.Types.ObjectId.isValid(assignee)) {
          return res.status(400).json({ message: 'Invalid assignee ID' });
        }
        if (!isWorkspaceMember(req.workspace, assignee)) {
          return res.status(400).json({ message: 'Assignee must be a member of this workspace' });
        }
        updates.assignee = assignee;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid update fields provided' });
    }

    const updatedTask = await Task.findOneAndUpdate(
      { _id: taskId, workspace: workspaceId },
      updates,
      { new: true, runValidators: true, actorId: req.user._id }
    )
      .populate('assignee', 'name email')
      .populate('createdBy', 'name email');

    if (!updatedTask) {
      return res.status(404).json({ message: 'Task not found' });
    }

    return res.status(200).json(updatedTask);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    return res.status(500).json({ message: 'Server error updating task' });
  }
};

/**
 * DELETE /api/workspaces/:workspaceId/tasks/:taskId
 * Delete a task (ADMIN only) and log TASK_DELETED in AuditLog.
 */
const deleteTask = async (req, res) => {
  try {
    const { workspaceId, taskId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const deletedTask = await Task.findOneAndDelete({
      _id: taskId,
      workspace: workspaceId,
    });

    if (!deletedTask) {
      return res.status(404).json({ message: 'Task not found' });
    }

    await AuditLog.create({
      task: deletedTask._id,
      workspace: deletedTask.workspace,
      actor: req.user._id,
      action: 'TASK_DELETED',
      updatedFields: [],
      changes: {
        title: deletedTask.title,
        status: deletedTask.status,
        priority: deletedTask.priority,
      },
    });

    return res.status(200).json({
      message: 'Task deleted successfully',
      taskId: deletedTask._id,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Server error deleting task' });
  }
};

/**
 * GET /api/workspaces/:workspaceId/logs
 * Return the latest 30 AuditLog entries populated with actor name and task title.
 */
const getWorkspaceLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find({ workspace: req.params.workspaceId })
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('actor', 'name email')
      .populate('task', 'title');

    return res.status(200).json(logs);
  } catch (error) {
    return res.status(500).json({ message: 'Server error fetching audit logs' });
  }
};

module.exports = {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
  getWorkspaceLogs,
};
