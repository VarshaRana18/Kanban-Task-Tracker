const mongoose = require('mongoose');
const Workspace = require('../models/Workspace');

/**
 * Authorize a workspace member based on their embedded role in workspace.members.
 * Attaches req.workspace and req.memberRole when authorized; returns 403 otherwise.
 */
const checkWorkspaceRole = (allowedRoles = []) => {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return async (req, res, next) => {
    try {
      if (!req.user || !req.user._id) {
        return res.status(403).json({ message: 'Access denied: authentication required' });
      }

      const { workspaceId } = req.params;
      if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
        return res.status(400).json({ message: 'Invalid workspace ID' });
      }

      const workspace = await Workspace.findById(workspaceId);
      if (!workspace) {
        return res.status(404).json({ message: 'Workspace not found' });
      }

      const userIdStr = req.user._id.toString();
      const member = workspace.members.find((entry) => {
        const memberUserId = entry.user && entry.user._id ? entry.user._id : entry.user;
        return memberUserId && memberUserId.toString() === userIdStr;
      });

      if (!member || !roles.includes(member.role)) {
        return res.status(403).json({ message: 'Access denied: insufficient workspace permissions' });
      }

      req.workspace = workspace;
      req.memberRole = member.role;
      return next();
    } catch (error) {
      return res.status(500).json({ message: 'Server error during workspace authorization' });
    }
  };
};

module.exports = { checkWorkspaceRole };
