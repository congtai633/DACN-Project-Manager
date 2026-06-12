const workspaceRepo      = require('./workspace.repository');
const memberRepo         = require('./workspace.member.repository');
const invitationRepo     = require('./workspace.invitation.repository');
const userRepo           = require('../user/user.repository');
const AppError           = require('../../shared/utils/AppError');
const { invalidateMemberCache } = require('../../shared/utils/cacheInvalidator');
const crypto             = require('crypto');

// ─── Helpers ──────────────────────────────────────────────────────────────────

const assertWorkspaceExists = async (id) => {
  const ws = await workspaceRepo.findById(id);
  if (!ws) throw new AppError('Workspace not found', 404);
  return ws;
};

const assertMemberRole = async (userId, workspaceId, ...allowedRoles) => {
  const member = await memberRepo.findMember(userId, workspaceId);
  if (!member) throw new AppError('You are not a member of this workspace', 403);
  if (!allowedRoles.includes(member.role))
    throw new AppError('Forbidden: Insufficient workspace role', 403);
  return member;
};

const resolveMember = async ({ userId, keyword, email, fullName }) => {
  if (userId) return userRepo.findById(userId);
  const text = keyword || email || fullName;
  if (!text) return null;
  const matches = await userRepo.findByNameOrEmail(text);
  if (matches.length > 1) {
    throw new AppError('Có nhiều tài khoản trùng tên. Vui lòng nhập email để chính xác hơn.', 422);
  }
  return matches[0] || null;
};

// ─── Workspace CRUD ───────────────────────────────────────────────────────────

const createWorkspace = async (ownerId, data) => {
  const existing = await workspaceRepo.findBySlug(data.slug);
  if (existing) throw new AppError('Workspace slug already taken', 409);

  const workspace = await workspaceRepo.create({ ...data, ownerId });

  await memberRepo.createMember(ownerId, workspace._id, 'admin');

  return workspace;
};

const getWorkspaceById = async (requesterId, workspaceId) => {
  const [workspace] = await Promise.all([
    assertWorkspaceExists(workspaceId),
    assertMemberRole(requesterId, workspaceId, 'admin', 'manager', 'member'),
  ]);
  return workspace;
};

// Multi-workspace: trả về tất cả workspace user đang tham gia kèm role
const getMyWorkspaces = async (userId) => {
  const memberships = await memberRepo.findUserWorkspaces(userId);

  // Nếu workspace đã bị xóa nhưng workspace_members còn record cũ,
  // populate('workspaceId') sẽ trả về null. Bỏ qua record mồ côi này
  // để API /iam/workspaces không bị 500 vì đọc null.toJSON().
  return memberships
    .filter((m) => m && m.workspaceId)
    .map((m) => {
      const workspace = typeof m.workspaceId.toJSON === 'function'
        ? m.workspaceId.toJSON()
        : m.workspaceId;

      return {
        ...workspace,
        id: workspace._id || workspace.id,
        workspaceId: workspace._id || workspace.id,
        role:     m.role,
        joinedAt: m.joinedAt,
      };
    });
};

// Tương thích với zip2 getMyWorkspace (nếu chỉ muốn lấy 1 mảng giống getMyWorkspaces)
const getMyWorkspace = async (userId) => {
  const workspaces = await getMyWorkspaces(userId);
  if (!workspaces.length) throw new AppError('You are not in any workspace', 404);
  return workspaces;
};

const updateWorkspace = async (requesterId, workspaceId, data) => {
  const workspace = await assertWorkspaceExists(workspaceId);
  const member    = await memberRepo.findMember(requesterId, workspaceId);

  const isOwner = String(workspace.ownerId) === String(requesterId);
  if (!isOwner && member?.role !== 'admin')
    throw new AppError('Forbidden: Only owner or admin can update workspace', 403);

  return workspaceRepo.updateById(workspaceId, data);
};

const deleteWorkspace = async (requesterId, workspaceId) => {
  const workspace = await assertWorkspaceExists(workspaceId);
  const member    = await memberRepo.findMember(requesterId, workspaceId);

  const isOwner = String(workspace.ownerId) === String(requesterId);
  if (!isOwner && member?.role !== 'admin')
    throw new AppError('Forbidden: Only owner or admin can delete workspace', 403);

  await workspaceRepo.deleteById(workspaceId);
};

// ─── Member & Invitation management ───────────────────────────────────────────

const getMembers = async (requesterId, workspaceId) => {
  await assertMemberRole(requesterId, workspaceId, 'admin', 'manager', 'member');
  return memberRepo.findMembers(workspaceId);
};

const addMember = async (requesterId, workspaceId, payload) => {
  await assertMemberRole(requesterId, workspaceId, 'admin');
  const workspace = await assertWorkspaceExists(workspaceId);

  const member = await resolveMember(payload || {});
  if (!member) throw new AppError('User not found', 404);
  if (!member.isActive) throw new AppError('User account is deactivated', 400);

  const existing = await memberRepo.findMemberAny(member._id, workspaceId);
  if (existing && existing.isActive) {
    throw new AppError('User is already a member of this workspace', 409);
  }

  const role = payload.role || 'member';

  const existingPending = await invitationRepo.findPendingForUserInWorkspace(workspaceId, member._id, member.email);
  if (existingPending) {
    throw new AppError('User already has a pending workspace invitation', 409);
  }

  const inviteToken = crypto.randomBytes(24).toString('hex');
  const invitation = await invitationRepo.createInvitation({
    workspaceId,
    email: member.email,
    userId: member._id,
    invitedBy: requesterId,
    role,
    inviteToken,
    status: 'pending',
  });

  return {
    member,
    workspace,
    invitation: { workspaceId, userId: member._id, email: member.email, role, inviteToken, status: 'pending' },
  };
};

const removeMember = async (requesterId, workspaceId, targetUserId) => {
  await assertMemberRole(requesterId, workspaceId, 'admin');

  if (String(requesterId) === String(targetUserId))
    throw new AppError('Cannot remove yourself from workspace', 400);

  const workspace = await assertWorkspaceExists(workspaceId);
  if (String(workspace.ownerId) === String(targetUserId))
    throw new AppError('Cannot remove the workspace owner', 400);

  const member = await memberRepo.findMember(targetUserId, workspaceId);
  if (!member) throw new AppError('User is not a member of this workspace', 404);

  await memberRepo.deactivateMember(targetUserId, workspaceId);
  invalidateMemberCache(String(targetUserId), String(workspaceId));
};

const updateMemberRole = async (requesterId, workspaceId, targetUserId, newRole) => {
  await assertMemberRole(requesterId, workspaceId, 'admin');

  if (String(requesterId) === String(targetUserId))
    throw new AppError('Cannot change your own role', 400);

  const workspace = await assertWorkspaceExists(workspaceId);
  if (String(workspace.ownerId) === String(targetUserId))
    throw new AppError('Cannot change the role of workspace owner', 400);

  const member = await memberRepo.findMember(targetUserId, workspaceId);
  if (!member) throw new AppError('User is not a member of this workspace', 404);

  const updated = await memberRepo.updateMemberRole(targetUserId, workspaceId, newRole);
  invalidateMemberCache(String(targetUserId), String(workspaceId));
  return updated;
};

const getMyInvitations = async (userId, email) => {
  const invitations = await invitationRepo.findPendingByUserOrEmail(userId, email);
  return invitations.map((invite) => ({
    id: invite._id,
    invitationId: invite._id,
    workspaceId: invite.workspaceId._id,
    workspaceName: invite.workspaceId.name,
    email: invite.email,
    userId: invite.userId,
    role: invite.role,
    inviteToken: invite.inviteToken,
    status: invite.status,
    invitedBy: invite.invitedBy,
  }));
};

const acceptInvitation = async (user, token) => {
  const invitation = await invitationRepo.findPendingByToken(token);
  if (!invitation) throw new AppError('Workspace invitation not found', 404);

  const normalizedEmail = String(user.email || '').toLowerCase();
  const userId = user.userId || user._id;
  const isMatch = String(invitation.userId || '') === String(userId) || 
                  (normalizedEmail && String(invitation.email || '').toLowerCase() === normalizedEmail);
  
  if (!isMatch) throw new AppError('Workspace invitation not found', 404);

  const existing = await memberRepo.findMemberAny(userId, invitation.workspaceId._id);
  if (existing) {
    if (!existing.isActive) {
      await memberRepo.reactivateMember(userId, invitation.workspaceId._id, invitation.role);
    } else if (existing.role !== invitation.role) {
      await memberRepo.updateMemberRole(userId, invitation.workspaceId._id, invitation.role);
    }
  } else {
    await memberRepo.createMember(userId, invitation.workspaceId._id, invitation.role);
  }
  
  invalidateMemberCache(String(userId), String(invitation.workspaceId._id));
  await invitationRepo.updateInvitationStatus(invitation._id, 'accepted');

  return { workspace: invitation.workspaceId };
};

const declineInvitation = async (user, token) => {
  const invitation = await invitationRepo.findPendingByToken(token);
  if (!invitation) throw new AppError('Workspace invitation not found', 404);

  const normalizedEmail = String(user.email || '').toLowerCase();
  const userId = user.userId || user._id;
  const isMatch = String(invitation.userId || '') === String(userId) || 
                  (normalizedEmail && String(invitation.email || '').toLowerCase() === normalizedEmail);
  
  if (!isMatch) throw new AppError('Workspace invitation not found', 404);

  await invitationRepo.updateInvitationStatus(invitation._id, 'declined');
  return { workspaceId: invitation.workspaceId._id, invitationId: invitation._id };
};

// ─── Internal — dùng bởi gateway để populate cache ────────────────────────────
const getMemberContext = async (userId, workspaceId) => {
  const member = await memberRepo.findMember(userId, workspaceId);
  if (!member) return null;
  return {
    workspaceId: member.workspaceId,
    role:        member.role,
    joinedAt:    member.joinedAt,
  };
};

module.exports = {
  createWorkspace,
  getWorkspaceById,
  getMyWorkspace,
  getMyWorkspaces,
  updateWorkspace,
  deleteWorkspace,
  getMembers,
  addMember,
  removeMember,
  updateMemberRole,
  getMyInvitations,
  acceptInvitation,
  declineInvitation,
  getMemberContext,
};
