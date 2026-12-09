const mongoose = require('mongoose');
const AuditLog = require('./AuditLog');

const IGNORED_AUDIT_FIELDS = new Set(['updatedAt', '__v']);

/**
 * Extract updated field names and their target values from a Mongoose update payload.
 */
const extractUpdatedFields = (update) => {
  if (!update || typeof update !== 'object' || Array.isArray(update)) {
    return { updatedFields: [], changes: {} };
  }

  const fields = new Set();
  const changes = {};

  for (const [key, value] of Object.entries(update)) {
    if (key.startsWith('$')) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [subKey, subValue] of Object.entries(value)) {
          if (!IGNORED_AUDIT_FIELDS.has(subKey)) {
            fields.add(subKey);
            changes[subKey] = key === '$unset' ? null : subValue;
          }
        }
      }
    } else if (!IGNORED_AUDIT_FIELDS.has(key)) {
      fields.add(key);
      changes[key] = value;
    }
  }

  return {
    updatedFields: Array.from(fields),
    changes,
  };
};

const taskSchema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['TODO', 'IN_PROGRESS', 'DONE'],
      default: 'TODO',
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      default: 'MEDIUM',
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

taskSchema.index({ workspace: 1, status: 1 });

taskSchema.post('findOneAndUpdate', async function (doc) {
  const options = typeof this.getOptions === 'function' ? this.getOptions() : this.options;
  const actorId = options && options.actorId;

  if (!doc || !actorId) {
    return;
  }

  const taskDoc = doc.value || doc;
  if (!taskDoc || !taskDoc._id) {
    return;
  }

  const { updatedFields, changes } = extractUpdatedFields(this.getUpdate());
  if (updatedFields.length === 0) {
    return;
  }

  await AuditLog.create({
    task: taskDoc._id,
    workspace: taskDoc.workspace,
    actor: actorId,
    action: 'UPDATE',
    updatedFields,
    changes,
  });
});

module.exports = mongoose.model('Task', taskSchema);
