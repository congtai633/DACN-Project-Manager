const projectRepo = require('./project.repository');
const AppError    = require('../../shared/utils/AppError');
const eventBus    = require('../../shared/events/eventBus');
const EVENTS      = require('../../shared/events/eventNames');
const { ROLE }    = require('../../shared/interfaces/enums');
const crypto      = require('crypto');
const UserLite    = require('./user-lite.model');
const taskRepo    = require('../task/task.repository');

// ── Helpers ───────────────────────────────────────────────────────────────────

const canManage = (role) => [ROLE.ADMIN, ROLE.MANAGER, 'admin', 'manager'].includes(String(role || '').toLowerCase());

const normalizeDateFields = (body = {}) => {
  const data = { ...body };
  if (data.dueDate) data.dueDate = new Date(data.dueDate);
  return data;
};

const calculateProjectProgress = async (projectId) => {
  const tasks = await taskRepo.findByProject(projectId);
  if (!tasks.length) return 0;
  const done = tasks.filter((task) => task.status === 'done').length;
  return Math.round((done / tasks.length) * 100);
};

const enrichProject = async (project) => {
  if (!project) return project;
  const obj = typeof project.toObject === 'function' ? project.toObject() : { ...project };
  const tasks = await taskRepo.findByProject(obj._id);
  const done = tasks.filter((task) => task.status === 'done').length;
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  obj.progress = progress;
  obj.taskStats = { total: tasks.length, done, pending: tasks.length - done };
  obj.inviteStats = {
    invited: obj.memberInvitations?.length || 0,
    accepted: obj.memberInvitations?.filter((invite) => invite.status === 'accepted').length || 0,
    pending: obj.memberInvitations?.filter((invite) => invite.status === 'pending').length || 0,
  };

  const memberIds = (obj.members || []).map((m) => m.userId).filter(Boolean);
  const users = memberIds.length
    ? await UserLite.find({ _id: { $in: memberIds } }).select('fullName email')
    : [];
  const userMap = users.reduce((map, user) => {
    map[String(user._id)] = user;
    return map;
  }, {});

  const acceptedInviteMap = (obj.memberInvitations || [])
    .filter((invite) => invite.status === 'accepted' && invite.userId)
    .reduce((map, invite) => {
      map[String(invite.userId)] = invite;
      return map;
    }, {});

  obj.memberDetails = (obj.members || []).map((member) => {
    const memberId = member.userId;
    const user = userMap[String(memberId)];
    const invite = acceptedInviteMap[String(memberId)];
    const memberFullName = member.fullName || member.name || '';
    const memberEmail = member.email || '';
    const displayName = user?.fullName || memberFullName || invite?.fullName || invite?.name || user?.email || memberEmail || invite?.email || 'Unknown user';
    return {
      _id: memberId,
      id: memberId,
      userId: memberId,
      role: member.role,
      projectRole: member.role,
      memberRole: member.role,
      fullName: displayName,
      name: displayName,
      email: user?.email || memberEmail || invite?.email || '',
    };
  });

  return obj;
};

const assertProjectAccess = async (projectId, userId, workspaceId) => {
  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found', 404);

  const isMember = project.members.some((m) => String(m.userId) === String(userId));
  const sameWorkspace = workspaceId && String(project.workspaceId) === String(workspaceId);

  // Người được mời bằng email có thể khác workspace của người tạo project.
  // Sau khi Accept, chỉ cần có userId trong members là được xem project.
  if (!isMember && !sameWorkspace) throw new AppError('Forbidden: You are not a member of this project', 403);
  if (sameWorkspace && !isMember) throw new AppError('Forbidden: You are not a member of this project', 403);

  return project;
};

// Lấy project role của user (manager/member) hoặc null nếu không phải member
const getProjectRole = (project, userId) => {
  const m = project.members.find((m) => String(m.userId) === String(userId));
  return m?.role ?? null;
};

// workspace admin có quyền cao nhất bất kể project role
const canManageProject = (workspaceRole, projectRole) =>
  workspaceRole === ROLE.ADMIN || projectRole === ROLE.MANAGER;


// ── CRUD ──────────────────────────────────────────────────────────────────────

const createProject = async ({ userId, email, role: workspaceRole, workspaceId }, body) => {
  if (workspaceRole !== ROLE.ADMIN && workspaceRole !== ROLE.MANAGER)
    throw new AppError('Forbidden: Only admin/manager can create projects', 403);

  const targetWorkspaceId = body.workspaceId || workspaceId;
  if (!targetWorkspaceId) throw new AppError('Workspace is required to create project', 400);
  const data = normalizeDateFields(body);
  delete data.workspaceId;

  const project = await projectRepo.create({
    ...data,
    workspaceId: targetWorkspaceId,
    ownerId: userId,
    members: [{ userId, role: ROLE.MANAGER, email: email || body.ownerEmail || '', fullName: body.ownerName || body.ownerFullName || email || '' }], // creator mặc định là manager
  });

  eventBus.emit(EVENTS.PROJECT_CREATED, {
    projectId: project._id, name: project.name,
    workspaceId: targetWorkspaceId, createdBy: userId,
  });

  return project;
};

const getProjects = async ({ userId, workspaceId, role: workspaceRole }, query = {}) => {
  const filters = {};
  if (query.status && query.status !== 'All') filters.status = query.status;

  const requestedWorkspaceId = query.workspaceId || workspaceId;
  const projects = await projectRepo.findVisibleForUser({
    userId,
    workspaceId: requestedWorkspaceId,
    // Workspace member thường chỉ thấy project mà mình đã được add vào.
    // Workspace admin/manager vẫn được xem toàn bộ project trong workspace để quản lý.
    canSeeWorkspaceProjects: canManage(workspaceRole),
  }, filters);
  const enriched = await Promise.all(projects.map(enrichProject));
  return enriched.sort((a, b) => new Date(b.lastOpenedAt || b.updatedAt) - new Date(a.lastOpenedAt || a.updatedAt));
};

const getProjectById = async ({ userId, workspaceId }, projectId) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  await projectRepo.updateById(projectId, { lastOpenedAt: new Date() });
  return enrichProject(project);
};

const updateProject = async ({ userId, role: workspaceRole, workspaceId }, projectId, body) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  const isOwner = String(project.ownerId) === String(userId);
  if (!isOwner && !canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden: Only admin/manager can update this project', 403);

  const updated = await projectRepo.updateById(projectId, normalizeDateFields(body));

  eventBus.emit(EVENTS.PROJECT_UPDATED, { projectId, updatedBy: userId, changes: body, workspaceId: project.workspaceId });

  return updated;
};

const deleteProject = async ({ userId, role: workspaceRole, workspaceId }, projectId) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);

  const isOwner = String(project.ownerId) === String(userId);
  if (!isOwner && workspaceRole !== ROLE.ADMIN)
    throw new AppError('Forbidden: Only owner or workspace admin can delete this project', 403);

  await projectRepo.deleteById(projectId);

  eventBus.emit(EVENTS.PROJECT_DELETED, { projectId, deletedBy: userId, workspaceId: project.workspaceId });
};

const archiveProject = async ({ userId, role: workspaceRole, workspaceId }, projectId) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden: Only admin/manager can archive projects', 403);

  return projectRepo.updateById(projectId, { isArchived: true });
};

// ── Members & Invitations ─────────────────────────────────────────────────────

const getMembers = async ({ userId, workspaceId }, projectId) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const enriched = await enrichProject(project);
  return enriched.memberDetails || [];
};

const addMember = async ({ userId, role: workspaceRole, workspaceId }, projectId, memberId, memberRole = ROLE.MEMBER, payload = {}) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden: Only admin/manager can add members', 403);

  const alreadyMember = project.members.some((m) => String(m.userId) === String(memberId));
  if (alreadyMember) throw new AppError('User is already a member of this project', 409);

  const updated = await projectRepo.addMember(projectId, memberId, memberRole, { email: payload.email || '', fullName: payload.fullName || payload.name || '' });

  eventBus.emit(EVENTS.PROJECT_MEMBER_ADDED, { projectId, memberId, addedBy: userId, workspaceId: project.workspaceId });

  return enrichProject(updated);
};

const updateMemberRole = async ({ userId, role: workspaceRole, workspaceId }, projectId, memberId, newRole) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden: Only admin/manager can change member roles', 403);

  const targetKey = String(memberId || '').trim();
  let targetMember = project.members.find((member) => String(member.userId) === targetKey);

  // Frontend đôi khi chỉ còn email trong modal member. Hỗ trợ đổi role theo email
  // bằng accepted invitation đã lưu trong project.
  if (!targetMember && targetKey.includes('@')) {
    const invite = (project.memberInvitations || []).find((item) =>
      item.status === 'accepted' && String(item.email || '').toLowerCase() === targetKey.toLowerCase() && item.userId
    );
    if (invite?.userId) targetMember = project.members.find((member) => String(member.userId) === String(invite.userId));
  }

  if (!targetMember) throw new AppError('Project member not found', 404);
  if (String(targetMember.userId) === String(project.ownerId) && newRole !== ROLE.MANAGER) {
    throw new AppError('Cannot demote project owner', 400);
  }

  const updated = await projectRepo.updateMemberRole(projectId, targetMember.userId, newRole);
  if (!updated) throw new AppError('Project member not found', 404);
  return enrichProject(updated);
};

const removeMember = async ({ userId, role: workspaceRole, workspaceId }, projectId, memberId) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden: Only admin/manager can remove members', 403);

  if (String(userId) === String(memberId))
    throw new AppError('Cannot remove yourself from project', 400);

  const updated = await projectRepo.removeMember(projectId, memberId);

  eventBus.emit(EVENTS.PROJECT_MEMBER_REMOVED, { projectId, memberId, removedBy: userId });

  return updated;
};

const getInviteStats = async ({ userId, workspaceId }, projectId) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const invitations = project.memberInvitations || [];
  return {
    invited: invitations.length,
    accepted: invitations.filter((invite) => invite.status === 'accepted').length,
    pending: invitations.filter((invite) => invite.status === 'pending').length,
    declined: invitations.filter((invite) => invite.status === 'declined').length,
    invitations,
  };
};

const resolveUserForInvite = async ({ userId, memberId, fullName, name, email }) => {
  const directId = userId || memberId;
  const displayName = fullName || name || '';
  const normalizedEmail = email ? String(email).trim().toLowerCase() : '';

  // IMPORTANT FIX:
  // Core-service and IAM-service use different Mongo databases. A user that already
  // exists in IAM/workspace_members may not exist yet in core_service.users.
  // When the frontend adds a member from the workspace list, userId is already the
  // trusted IAM user id, so do NOT fail just because UserLite is missing in core DB.
  if (directId) {
    const user = await UserLite.findById(directId).catch(() => null);
    return user || {
      _id: directId,
      email: normalizedEmail,
      fullName: displayName || normalizedEmail || `User ${String(directId).slice(-6)}`,
      isActive: true,
      __fromPayload: true,
    };
  }

  if (normalizedEmail) return UserLite.findOne({ email: normalizedEmail, isActive: true });

  const keyword = String(displayName || '').trim();
  if (!keyword) return null;
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exact = await UserLite.findOne({ fullName: new RegExp(`^${escaped}$`, 'i'), isActive: true });
  if (exact) return exact;

  const matches = await UserLite.find({ fullName: new RegExp(escaped, 'i'), isActive: true }).limit(2);
  if (matches.length > 1) throw new AppError('Có nhiều tài khoản trùng họ tên. Vui lòng mời bằng email để chính xác hơn.', 422);
  return matches[0] || null;
};


const inviteByEmail = async ({ userId, role: workspaceRole, workspaceId }, projectId, email) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);
  
  if (!canManageProject(workspaceRole, projectRole)) 
    throw new AppError('Forbidden: Only project owner/admin/manager can invite members', 403);

  const normalizedEmail = String(email).trim().toLowerCase();
  const invitedUser = await UserLite.findOne({ email: normalizedEmail, isActive: true });
  const invitedUserId = invitedUser?._id || null;

  if (invitedUserId && project.members.some((m) => String(m.userId) === String(invitedUserId))) {
    throw new AppError('Tài khoản này đã là thành viên của project.', 409);
  }

  const existingPending = project.memberInvitations?.some((invite) =>
    invite.status === 'pending' && (
      String(invite.email || '').toLowerCase() === normalizedEmail ||
      (invitedUserId && String(invite.userId || '') === String(invitedUserId))
    )
  );
  if (existingPending) throw new AppError('Tài khoản/email này đã có lời mời đang chờ.', 409);

  const token = crypto.randomBytes(24).toString('hex');
  const updated = await projectRepo.addInvitation(projectId, {
    email: normalizedEmail,
    userId: invitedUserId,
    invitedBy: userId,
    inviteToken: token,
    status: 'pending',
  });

  eventBus.emit(EVENTS.PROJECT_MEMBER_INVITED, {
    projectId, email: normalizedEmail, userId: invitedUserId, invitedBy: userId, inviteToken: token, projectName: project.name,
  });
  return { project: updated, inviteToken: token, inviteLink: `/projects/${projectId}/accept-invite?token=${token}` };
};

const inviteExistingMember = async ({ userId, role: workspaceRole, workspaceId }, projectId, payload = {}) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole)) 
    throw new AppError('Forbidden: Only project owner/admin/manager can invite members', 403);

  const member = await resolveUserForInvite(payload || {});
  if (!member?._id) throw new AppError('Không tìm thấy tài khoản. Hãy nhập đúng họ tên/email đã đăng ký.', 404);

  const memberId = member._id;
  const memberEmail = String(member.email || payload.email || '').trim().toLowerCase();
  const memberFullName = String(member.fullName || payload.fullName || payload.name || memberEmail || '').trim();
  const memberRole = payload.role === ROLE.MANAGER ? ROLE.MANAGER : ROLE.MEMBER;

  if (String(memberId) === String(userId)) throw new AppError('Bạn đã là thành viên của project này.', 409);
  if (project.members.some((m) => String(m.userId) === String(memberId))) {
    throw new AppError('Người này đã là thành viên của project.', 409);
  }

  const updated = await projectRepo.addMember(projectId, memberId, memberRole, { email: memberEmail, fullName: memberFullName });
  await projectRepo.addInvitation(projectId, {
    userId: memberId,
    email: memberEmail || null,
    fullName: memberFullName || null,
    invitedBy: userId,
    status: 'accepted',
    acceptedAt: new Date(),
  });

  eventBus.emit(EVENTS.PROJECT_MEMBER_ADDED, { projectId, memberId, addedBy: userId });
  eventBus.emit(EVENTS.PROJECT_INVITE_ACCEPTED, { projectId, memberId, acceptedBy: memberId });
  return enrichProject(updated);
};

const getMyInvitations = async ({ userId, email }) => {
  const projects = await projectRepo.findPendingInvitationsForUser({ userId, email });
  return projects.flatMap((project) =>
    (project.memberInvitations || [])
      .filter((invite) => invite.status === 'pending')
      .filter((invite) =>
        String(invite.userId || '') === String(userId) ||
        (email && String(invite.email || '').toLowerCase() === String(email).toLowerCase())
      )
      .map((invite) => ({
        id: invite._id,
        projectId: project._id,
        projectName: project.name,
        email: invite.email,
        inviteToken: invite.inviteToken,
        invitedAt: invite.invitedAt,
        status: invite.status,
      }))
  );
};

const acceptInvite = async ({ userId, workspaceId, email }, token) => {
  const project = await projectRepo.findInvitationByToken(token);
  if (!project) throw new AppError('Invite not found or expired', 404);

  const invite = project.memberInvitations.find((item) => item.inviteToken === token);
  if (!invite) throw new AppError('Invite not found', 404);
  if (invite.status === 'accepted') return project;

  const invitedById = String(invite.userId || '') === String(userId);
  const invitedByEmail = email && String(invite.email || '').toLowerCase() === String(email).toLowerCase();
  if (!invitedById && !invitedByEmail) throw new AppError('Invite does not belong to this account', 403);

  const alreadyMember = project.members.some((m) => String(m.userId) === String(userId));
  if (!alreadyMember) {
    await projectRepo.addMember(project._id, userId, ROLE.MEMBER, { email: email || invite.email || '', fullName: invite.fullName || invite.name || email || invite.email || '' });
  }
  
  const updated = await projectRepo.updateInvitation(project._id, invite._id, {
    userId,
    status: 'accepted',
    acceptedAt: new Date(),
  });
  eventBus.emit(EVENTS.PROJECT_INVITE_ACCEPTED, { projectId: project._id, memberId: userId, acceptedBy: userId });
  return updated;
};

const declineInvite = async ({ userId, email }, token) => {
  const project = await projectRepo.findInvitationByToken(token);
  if (!project) throw new AppError('Invite not found or expired', 404);

  const invite = project.memberInvitations.find((item) => item.inviteToken === token);
  if (!invite) throw new AppError('Invite not found', 404);
  if (invite.status === 'declined') return project;
  if (invite.status === 'accepted') throw new AppError('Invite already accepted', 409);

  const invitedById = String(invite.userId || '') === String(userId);
  const invitedByEmail = email && String(invite.email || '').toLowerCase() === String(email).toLowerCase();
  if (!invitedById && !invitedByEmail) throw new AppError('Invite does not belong to this account', 403);

  return projectRepo.updateInvitation(project._id, invite._id, {
    userId,
    status: 'declined',
    declinedAt: new Date(),
  });
};

// ── Milestones ────────────────────────────────────────────────────────────────

const addMilestone = async ({ userId, role: workspaceRole, workspaceId }, projectId, data) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden: Only admin/manager can add milestones', 403);
  return projectRepo.addMilestone(projectId, data);
};

const updateMilestone = async ({ userId, role: workspaceRole, workspaceId }, projectId, milestoneId, data) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden', 403);
  return projectRepo.updateMilestone(projectId, milestoneId, data);
};

const deleteMilestone = async ({ userId, role: workspaceRole, workspaceId }, projectId, milestoneId) => {
  const project = await assertProjectAccess(projectId, userId, workspaceId);
  const projectRole = getProjectRole(project, userId);

  if (!canManageProject(workspaceRole, projectRole))
    throw new AppError('Forbidden: Only admin/manager can delete milestones', 403);
  return projectRepo.deleteMilestone(projectId, milestoneId);
};

module.exports = {
  createProject, getProjects, getProjectById,
  updateProject, deleteProject, archiveProject,
  getMembers, addMember, updateMemberRole, removeMember,
  inviteByEmail, inviteExistingMember, acceptInvite, declineInvite, getInviteStats, getMyInvitations,
  addMilestone, updateMilestone, deleteMilestone,
};
