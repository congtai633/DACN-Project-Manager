const taskRepo = require('./task.repository');
const projectRepo = require('../project/project.repository');
const UserLite = require('../project/user-lite.model');
const AppError = require('../../shared/utils/AppError');
const eventBus = require('../../shared/events/eventBus');
const EVENTS   = require('../../shared/events/eventNames');
const { TASK_STATUS } = require('../../shared/interfaces/enums');

// Whitelist filter keys — ngăn NoSQL injection từ query params
const ALLOWED_FILTERS = ['status', 'priority', 'assigneeId', 'dueDate', 'parentTaskId'];

const sanitizeFilters = (raw = {}) =>
  Object.fromEntries(
    Object.entries(raw).filter(([k]) => ALLOWED_FILTERS.includes(k))
  );

// ── Helpers ───────────────────────────────────────────────────────────────────

const assertTaskAccess = async ({ taskId, userId, workspaceId, role: workspaceRole }) => {
  const task = await taskRepo.findById(taskId);
  if (!task) throw new AppError('Task not found', 404);
  if (String(task.workspaceId) !== String(workspaceId))
    throw new AppError('Task not found', 404);

  const project = task.projectId ? await projectRepo.findById(task.projectId) : null;
  const workspaceManager = isWorkspaceManager(workspaceRole);
  const isProjectMember = project ? getProjectMemberIds(project).includes(String(userId)) : false;

  if (!workspaceManager && !isProjectMember && String(task.assigneeId || '') !== String(userId)) {
    throw new AppError('Forbidden: You are not a member of this task project', 403);
  }

  return task;
};

const getProjectMemberIds = (project = {}) =>
  (project.members || []).map((member) => String(member.userId)).filter(Boolean);

const getProjectRole = (project = {}, userId) => {
  if (!project || !userId) return null;
  const member = (project.members || []).find((item) => String(item.userId || '') === String(userId));
  return member ? String(member.role || '').toLowerCase() : null;
};

const isWorkspaceManager = (workspaceRole) =>
  ['admin', 'manager'].includes(String(workspaceRole || '').toLowerCase());

const canManageTasksInProject = ({ userId, workspaceRole }, project = {}) =>
  isWorkspaceManager(workspaceRole) || getProjectRole(project, userId) === 'manager';

const isTaskAssignee = (task = {}, userId) =>
  Boolean(task?.assigneeId && userId && String(task.assigneeId) === String(userId));

const assertTaskManagerAccess = async ({ userId, workspaceId, role: workspaceRole }, taskOrProjectId, mode = 'task') => {
  const project = mode === 'project'
    ? await assertProjectInWorkspace(taskOrProjectId, workspaceId)
    : await assertProjectInWorkspace((taskOrProjectId || {}).projectId, workspaceId);

  if (!canManageTasksInProject({ userId, workspaceRole }, project)) {
    throw new AppError('Forbidden: Only workspace admin/manager or project manager can manage tasks in this project', 403);
  }

  return project;
};

const assertProjectInWorkspace = async (projectId, workspaceId) => {
  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found', 404);
  if (String(project.workspaceId) !== String(workspaceId)) {
    throw new AppError('Project not found in this workspace', 404);
  }
  return project;
};

const assertAssigneeInProject = async (projectId, workspaceId, assigneeId) => {
  if (!assigneeId) return;

  const project = await assertProjectInWorkspace(projectId, workspaceId);
  const isProjectMember = getProjectMemberIds(project).includes(String(assigneeId));
  if (!isProjectMember) {
    throw new AppError('Assignee must be a member of this project. Add this workspace member to the project first.', 400);
  }
};

const assertTaskDeadlineWithinProject = (project = {}, dueDate) => {
  if (!dueDate) {
    throw new AppError('Task deadline is required', 400);
  }

  if (!project.dueDate) {
    throw new AppError('Project deadline is required before creating tasks', 400);
  }

  const taskDeadline = new Date(dueDate);
  const projectDeadline = new Date(project.dueDate);
  if (Number.isNaN(taskDeadline.getTime())) {
    throw new AppError('Invalid task deadline', 400);
  }
  if (Number.isNaN(projectDeadline.getTime())) {
    throw new AppError('Invalid project deadline', 400);
  }

  taskDeadline.setHours(23, 59, 59, 999);
  projectDeadline.setHours(23, 59, 59, 999);

  if (taskDeadline > projectDeadline) {
    throw new AppError('Task deadline must be earlier than or equal to project deadline', 400);
  }
};


const getProjectMemberInfo = (project = {}, userId) => {
  if (!project || !userId) return null;
  const id = String(userId);
  const members = Array.isArray(project.members) ? project.members : [];
  const member = members.find((item) => String(item.userId || '') === id);
  const invitations = Array.isArray(project.memberInvitations) ? project.memberInvitations : [];
  const invite = invitations.find((item) =>
    item?.status === 'accepted' && String(item.userId || '') === id
  );

  if (!member && !invite) return null;
  const email = member?.email || invite?.email || '';
  const fullName = member?.fullName || invite?.fullName || invite?.name || email || `User ${id.slice(-6)}`;
  return {
    _id: userId,
    id: userId,
    userId,
    fullName,
    name: fullName,
    email,
    avatarUrl: null,
  };
};

const assertCanCreateTaskInProject = async ({ userId, role: workspaceRole, workspaceId }, projectId) => {
  const project = await assertProjectInWorkspace(projectId, workspaceId);

  if (!canManageTasksInProject({ userId, workspaceRole }, project)) {
    throw new AppError('Forbidden: Only workspace admin/manager or project manager can create tasks in this project', 403);
  }

  return project;
};

const enrichTask = async (task) => {
  if (!task) return task;
  const obj = typeof task.toObject === 'function' ? task.toObject() : { ...task };

  const [project, assignee] = await Promise.all([
    obj.projectId ? projectRepo.findById(obj.projectId).catch(() => null) : null,
    obj.assigneeId ? UserLite.findById(obj.assigneeId).select('fullName email avatarUrl').catch(() => null) : null,
  ]);

  if (project) {
    obj.projectName = project.name;
    obj.project = { _id: project._id, id: project._id, name: project.name, workspaceId: project.workspaceId };
  }

  const assigneeInfo = assignee
    ? {
        _id: assignee._id,
        id: assignee._id,
        userId: assignee._id,
        fullName: assignee.fullName || assignee.email || '',
        name: assignee.fullName || assignee.email || '',
        email: assignee.email || '',
        avatarUrl: assignee.avatarUrl || null,
      }
    : getProjectMemberInfo(project, obj.assigneeId);

  if (assigneeInfo) {
    obj.assigneeName = assigneeInfo.fullName || assigneeInfo.email || '';
    obj.assigneeEmail = assigneeInfo.email || '';
    obj.assignee = assigneeInfo;
  }

  return obj;
};

const enrichTasks = (tasks = []) => Promise.all(tasks.map(enrichTask));

// ── CRUD ──────────────────────────────────────────────────────────────────────

const createTask = async ({ userId, role, workspaceId }, body) => {
  const project = await assertCanCreateTaskInProject({ userId, role, workspaceId }, body.projectId);
  assertTaskDeadlineWithinProject(project, body.dueDate);
  await assertAssigneeInProject(body.projectId, workspaceId, body.assigneeId);

  const task = await taskRepo.create({ ...body, workspaceId, createdBy: userId });

  eventBus.emit(EVENTS.TASK_CREATED, {
    taskId: task._id, title: task.title,
    projectId: task.projectId, workspaceId,
    createdBy: userId,
  });

  if (task.assigneeId) {
    eventBus.emit(EVENTS.TASK_ASSIGNED, {
      taskId: task._id, title: task.title,
      assigneeId: task.assigneeId,
      assignedBy: userId, projectId: task.projectId,
    });
  }

  return enrichTask(task);
};

const getTasks = async ({ userId, workspaceId, role: workspaceRole }, query = {}) => {
  const filters = sanitizeFilters(query);

  const page  = Math.max(1, parseInt(query.page)  || 1);
  const limit = Math.min(100, parseInt(query.limit) || 20);
  const skip  = (page - 1) * limit;

  if (query.projectId) {
    const project = await projectRepo.findById(query.projectId);
    if (!project || String(project.workspaceId) !== String(workspaceId)) throw new AppError('Project not found', 404);
    const workspaceManager = isWorkspaceManager(workspaceRole);
    const isProjectMember = getProjectMemberIds(project).includes(String(userId));
    if (!workspaceManager && !isProjectMember) throw new AppError('Forbidden: You are not a member of this project', 403);

    const tasks = await taskRepo.findByProject(query.projectId, filters, { skip, limit });
    return enrichTasks(tasks);
  }

  const workspaceManager = isWorkspaceManager(workspaceRole);
  const projects = await projectRepo.findVisibleForUser({
    userId,
    workspaceId,
    canSeeWorkspaceProjects: workspaceManager,
  });
  const projectIds = projects.map((project) => project._id);
  const tasks = await taskRepo.findByProjects(projectIds, filters, { skip, limit });
  return enrichTasks(tasks);
};

const getMyTasks = async ({ userId, workspaceId }, query = {}) => {
  const filters = sanitizeFilters(query);
  const tasks = await taskRepo.findByAssignee(userId, { workspaceId, ...filters });
  return enrichTasks(tasks);
};

const getTaskById = async (user, taskId) => {
  const task = await assertTaskAccess({ ...user, taskId });
  return enrichTask(task);
};

const getSubTasks = async ({ userId, workspaceId, role }, parentTaskId) => {
  await assertTaskAccess({ userId, workspaceId, role, taskId: parentTaskId });
  return taskRepo.findSubTasks(parentTaskId);
};

const updateTask = async ({ userId, workspaceId, role }, taskId, body) => {
  const task = await assertTaskAccess({ userId, workspaceId, role, taskId });
  await assertTaskManagerAccess({ userId, workspaceId, role }, task, 'task');

  if (body.projectId || body.workspaceId || body.createdBy) {
    throw new AppError('Cannot change task project/workspace/creator from update task API', 400);
  }
  if (body.assigneeId !== undefined) {
    await assertAssigneeInProject(task.projectId, workspaceId, body.assigneeId);
  }
  if (body.dueDate !== undefined) {
    const project = await assertProjectInWorkspace(task.projectId, workspaceId);
    assertTaskDeadlineWithinProject(project, body.dueDate);
  }
  const updated = await taskRepo.updateById(taskId, body);
  eventBus.emit(EVENTS.TASK_UPDATED, { taskId, updatedBy: userId, changes: body });
  return enrichTask(updated);
};

const changeStatus = async ({ userId, workspaceId, role }, taskId, newStatus) => {
  const task = await assertTaskAccess({ userId, workspaceId, role, taskId });
  const project = await assertProjectInWorkspace(task.projectId, workspaceId);
  const canManage = canManageTasksInProject({ userId, workspaceRole: role }, project);
  const assigneeCompletingOwnTask = isTaskAssignee(task, userId) && newStatus === TASK_STATUS.DONE;

  if (!canManage && !assigneeCompletingOwnTask) {
    throw new AppError('Forbidden: You can only mark your own assigned task as Done. Other status changes require project manager permission.', 403);
  }

  const oldStatus = task.status;

  // BUG FIX (từ backend_fixed):
  // updated: { completedAt: null } cho MỌI status → sai, xóa mất completedAt khi đang DONE
  // fixed:   chỉ reset completedAt khi task đang ở DONE và chuyển sang status khác
  let extra = {};
  if (newStatus === TASK_STATUS.DONE) {
    extra = { completedAt: new Date() };
  } else if (oldStatus === TASK_STATUS.DONE) {
    extra = { completedAt: null }; // Chỉ reset khi rời khỏi DONE
  }

  const updated = await taskRepo.updateById(taskId, { status: newStatus, ...extra });

  eventBus.emit(EVENTS.TASK_STATUS_CHANGED, {
    taskId, title: task.title,
    oldStatus, newStatus,
    changedBy: userId, projectId: task.projectId,
    assigneeId: task.assigneeId,
  });

  return enrichTask(updated);
};

const assignTask = async ({ userId, workspaceId, role }, taskId, assigneeId) => {
  const task    = await assertTaskAccess({ userId, workspaceId, role, taskId });
  await assertTaskManagerAccess({ userId, workspaceId, role }, task, 'task');
  await assertAssigneeInProject(task.projectId, workspaceId, assigneeId);
  const updated = await taskRepo.updateById(taskId, { assigneeId });

  eventBus.emit(EVENTS.TASK_ASSIGNED, {
    taskId, title: task.title,
    assigneeId, assignedBy: userId, projectId: task.projectId,
  });

  return enrichTask(updated);
};

const deleteTask = async ({ userId, workspaceId, role }, taskId) => {
  const task = await assertTaskAccess({ userId, workspaceId, role, taskId });
  await assertTaskManagerAccess({ userId, workspaceId, role }, task, 'task');

  // Xóa subtask trước — tránh orphan records
  await taskRepo.deleteSubTasks(taskId);
  await taskRepo.deleteById(taskId);

  eventBus.emit(EVENTS.TASK_DELETED, { taskId, deletedBy: userId, workspaceId });
};

// ── Time Tracking ─────────────────────────────────────────────────────────────

const logTime = async ({ userId, workspaceId, role }, taskId, entry) => {
  await assertTaskAccess({ userId, workspaceId, role, taskId });
  return taskRepo.pushTimeEntry(taskId, { ...entry, userId });
};

module.exports = {
  createTask, getTasks, getMyTasks, getTaskById, getSubTasks,
  updateTask, changeStatus, assignTask, deleteTask, logTime,
};
