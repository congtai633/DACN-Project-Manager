const { WorkspaceInvitation } = require('./workspace.invitation.model');

const createInvitation = (data) => WorkspaceInvitation.create(data);

const findPendingByToken = (inviteToken) =>
  WorkspaceInvitation.findOne({ inviteToken, status: 'pending' }).populate('workspaceId');

const findPendingByUserOrEmail = (userId, email) => {
  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (email) orConditions.push({ email: String(email).toLowerCase() });
  
  if (orConditions.length === 0) return Promise.resolve([]);

  return WorkspaceInvitation.find({
    status: 'pending',
    $or: orConditions,
  }).populate('workspaceId', 'name slug logoUrl');
};

const findPendingForUserInWorkspace = (workspaceId, userId, email) => {
  const orConditions = [];
  if (userId) orConditions.push({ userId });
  if (email) orConditions.push({ email: String(email).toLowerCase() });
  
  if (orConditions.length === 0) return Promise.resolve(null);

  return WorkspaceInvitation.findOne({
    workspaceId,
    status: 'pending',
    $or: orConditions,
  });
};

const updateInvitationStatus = (id, status) => {
  const updateData = { status };
  if (status === 'accepted') updateData.acceptedAt = new Date();
  if (status === 'declined') updateData.declinedAt = new Date();

  return WorkspaceInvitation.findByIdAndUpdate(id, updateData, { new: true });
};

module.exports = {
  createInvitation,
  findPendingByToken,
  findPendingByUserOrEmail,
  findPendingForUserInWorkspace,
  updateInvitationStatus,
};
