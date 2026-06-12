const Project = require('./project.model');

const findById        = (id)          => Project.findById(id);
const findByWorkspace = (workspaceId, q = {}) =>
  Project.find({ workspaceId, isArchived: false, ...q });
const findByMember    = (userId, q = {})      =>
  Project.find({ 'members.userId': userId, isArchived: false, ...q });

const findVisibleForUser = ({ workspaceId, userId, canSeeWorkspaceProjects = false }, q = {}) => {
  const match = { isArchived: false, ...q };

  if (canSeeWorkspaceProjects && workspaceId) {
    match.workspaceId = workspaceId;
    return Project.find(match);
  }

  if (userId) match['members.userId'] = userId;
  if (workspaceId) match.workspaceId = workspaceId;
  return Project.find(match);
};

const create     = (data) => Project.create(data);

const updateById = (id, data) =>
  Project.findByIdAndUpdate(id, data, { new: true, runValidators: true });

const deleteById = (id) => Project.findByIdAndDelete(id);

const addMember = async (id, userId, role = 'member', meta = {}) => {
  const project = await Project.findById(id);
  if (!project) return null;

  const existing = (project.members || []).find((member) => String(member.userId) === String(userId));
  if (existing) {
    if (role) existing.role = role;
    if (meta.fullName !== undefined) existing.fullName = meta.fullName || existing.fullName || '';
    if (meta.email !== undefined) existing.email = meta.email || existing.email || '';
    await project.save();
    return project;
  }

  project.members.push({
    userId,
    role,
    fullName: meta.fullName || '',
    email: meta.email || '',
  });
  await project.save();
  return project;
};

const updateMemberRole = async (id, userId, role) => {
  const project = await Project.findById(id);
  if (!project) return null;

  let changed = false;
  (project.members || []).forEach((member) => {
    if (String(member.userId) === String(userId)) {
      member.role = role;
      changed = true;
    }
  });

  if (!changed) return null;
  await project.save();
  return project;
};

const removeMember = (id, userId) =>
  Project.findByIdAndUpdate(
    id,
    { $pull: { members: { userId } } },
    { new: true }
  );

const addMilestone = (id, milestone) =>
  Project.findByIdAndUpdate(id, { $push: { milestones: milestone } }, { new: true });

const updateMilestone = (id, milestoneId, data) =>
  Project.findOneAndUpdate(
    { _id: id, 'milestones._id': milestoneId },
    { $set: { 'milestones.$': { _id: milestoneId, ...data } } },
    { new: true }
  );

const deleteMilestone = (id, milestoneId) =>
  Project.findByIdAndUpdate(
    id,
    { $pull: { milestones: { _id: milestoneId } } },
    { new: true }
  );

const addInvitation = (id, invite) =>
  Project.findByIdAndUpdate(id, { $push: { memberInvitations: invite } }, { new: true, runValidators: true });

const updateInvitation = (projectId, invitationId, data) =>
  Project.findOneAndUpdate(
    { _id: projectId, 'memberInvitations._id': invitationId },
    { $set: Object.entries(data).reduce((acc, [key, value]) => {
      acc[`memberInvitations.$.${key}`] = value;
      return acc;
    }, {}) },
    { new: true, runValidators: true }
  );

const findInvitationByToken = (token) =>
  Project.findOne({ 'memberInvitations.inviteToken': token, isArchived: false });

const findPendingInvitationsForUser = ({ userId, email }) => {
  const or = [];
  if (userId) or.push({ userId });
  if (email) or.push({ email: String(email).toLowerCase() });
  if (or.length === 0) return Promise.resolve([]);
  return Project.find({
    isArchived: false,
    memberInvitations: {
      $elemMatch: {
        status: 'pending',
        $or: or,
      },
    },
  });
};

module.exports = {
  findById, findByWorkspace, findByMember, findVisibleForUser,
  create, updateById, deleteById,
  addMember, updateMemberRole, removeMember,
  addMilestone, updateMilestone, deleteMilestone,
  addInvitation, updateInvitation, findInvitationByToken, findPendingInvitationsForUser,
};
