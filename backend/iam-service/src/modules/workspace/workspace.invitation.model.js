const mongoose = require('mongoose');
const { ROLES } = require('./workspace.model');

const workspaceInvitationSchema = new mongoose.Schema(
  {
    workspaceId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Workspace',
      required: true,
    },
    email: {
      type:      String,
      trim:      true,
      lowercase: true,
    },
    userId: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },
    invitedBy: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },
    role: {
      type:    String,
      enum:    ROLES,
      default: 'member',
    },
    inviteToken: {
      type:     String,
      required: true,
      unique:   true,
    },
    status: {
      type:    String,
      enum:    ['pending', 'accepted', 'declined'],
      default: 'pending',
    },
    acceptedAt: {
      type:    Date,
      default: null,
    },
    declinedAt: {
      type:    Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => { delete ret.__v; return ret; },
    },
  }
);

// Indexes cho việc lookup nhanh
workspaceInvitationSchema.index({ workspaceId: 1, status: 1 });
workspaceInvitationSchema.index({ inviteToken: 1 }, { unique: true });
workspaceInvitationSchema.index({ email: 1, status: 1 });
workspaceInvitationSchema.index({ userId: 1, status: 1 });

const WorkspaceInvitation = mongoose.model('WorkspaceInvitation', workspaceInvitationSchema);

module.exports = { WorkspaceInvitation };
