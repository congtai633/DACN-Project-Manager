const mongoose = require('mongoose');
const { PROJECT_VISIBILITY, ROLE } = require('../../shared/interfaces/enums');

const inviteSchema = new mongoose.Schema({
  email:      { type: String, trim: true, lowercase: true, default: null },
  fullName:   { type: String, trim: true, default: null },
  userId:     { type: mongoose.Schema.Types.ObjectId, default: null },
  invitedBy:  { type: mongoose.Schema.Types.ObjectId, required: true },
  status:     { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
  inviteToken:{ type: String, default: null },
  invitedAt:  { type: Date, default: Date.now },
  acceptedAt: { type: Date, default: null },
}, { _id: true });

const milestoneSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  dueDate:     { type: Date,    default: null },
  isCompleted: { type: Boolean, default: false },
}, { _id: true });

// ProjectMember: role riêng biệt cho từng project
// Tách khỏi workspace role — 1 user có thể là manager ở project X,
// nhưng chỉ member ở project Y trong cùng workspace.
const projectMemberSchema = new mongoose.Schema({
  userId:   { type: mongoose.Schema.Types.ObjectId, required: true },
  role:     { type: String, enum: [ROLE.MANAGER, ROLE.MEMBER], default: ROLE.MEMBER },
  // Snapshot từ IAM để core-service vẫn hiển thị được tên/email kể cả khi không có UserLite.
  fullName: { type: String, trim: true, default: '' },
  email:    { type: String, trim: true, lowercase: true, default: '' },
}, { _id: false });

const projectSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status:      { type: String, default: 'Planning', trim: true },
    dueDate:     { type: Date,   default: null },
    visibility:  {
      type:    String,
      enum:    Object.values(PROJECT_VISIBILITY),
      default: PROJECT_VISIBILITY.PRIVATE,
    },
    workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    ownerId:     { type: mongoose.Schema.Types.ObjectId, required: true },
    // members là array object { userId, role }
    members:     [projectMemberSchema],
    memberInvitations: [inviteSchema],
    lastOpenedAt: { type: Date, default: null },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    milestones:  [milestoneSchema],
    isArchived:  { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { transform: (_, ret) => { delete ret.__v; return ret; } },
  }
);

projectSchema.index({ workspaceId: 1, isArchived: 1 });
projectSchema.index({ workspaceId: 1, updatedAt: -1 });
projectSchema.index({ 'members.userId': 1 });
projectSchema.index({ 'memberInvitations.email': 1 });
projectSchema.index({ 'memberInvitations.userId': 1 });

module.exports = mongoose.model('Project', projectSchema);
