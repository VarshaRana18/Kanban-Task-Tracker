const Workspace = require('../models/Workspace');
const User = require('../models/User');

/**
 * POST /api/workspaces
 * Create a new workspace and add the creator as ADMIN.
 */
const createWorkspace = async (req, res) => {
  try {
    const { name, description } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Workspace name is required' });
    }

    const workspace = await Workspace.create({
      name: String(name).trim(),
      description: description ? String(description).trim() : '',
      members: [
        {
          user: req.user._id,
          role: 'ADMIN',
        },
      ],
    });

    return res.status(201).json(workspace);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    return res.status(500).json({ message: 'Server error creating workspace' });
  }
};

/**
 * GET /api/workspaces
 * Return all workspaces where the authenticated user is a member.
 */
const getWorkspaces = async (req, res) => {
  try {
    const workspaces = await Workspace.find({ 'members.user': req.user._id })
      .populate('members.user', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json(workspaces);
  } catch (error) {
    return res.status(500).json({ message: 'Server error fetching workspaces' });
  }
};

/**
 * POST /api/workspaces/:workspaceId/members
 * Find a user by email and add them to the workspace with role 'MEMBER'.
 */
const addMember = async (req, res) => {
  try {
    const { email } = req.body || {};

    if (!email || !String(email).trim()) {
      return res.status(400).json({ message: 'Member email is required' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const userToAdd = await User.findOne({ email: normalizedEmail }).select('name email');

    if (!userToAdd) {
      return res.status(404).json({ message: 'User not found with this email' });
    }

    const alreadyMember = req.workspace.members.some((entry) => {
      const memberUserId = entry.user && entry.user._id ? entry.user._id : entry.user;
      return memberUserId && memberUserId.toString() === userToAdd._id.toString();
    });

    if (alreadyMember) {
      return res.status(409).json({ message: 'User is already a member of this workspace' });
    }

    req.workspace.members.push({
      user: userToAdd._id,
      role: 'MEMBER',
    });

    await req.workspace.save();
    await req.workspace.populate('members.user', 'name email');

    return res.status(200).json(req.workspace);
  } catch (error) {
    return res.status(500).json({ message: 'Server error adding workspace member' });
  }
};

module.exports = {
  createWorkspace,
  getWorkspaces,
  addMember,
};
