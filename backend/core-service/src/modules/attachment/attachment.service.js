const path     = require('path');
const repo     = require('./attachment.repository');
const taskRepo = require('../task/task.repository');
const projectRepo = require('../project/project.repository');
const AppError = require('../../shared/utils/AppError');
const eventBus = require('../../shared/events/eventBus');
const EVENTS   = require('../../shared/events/eventNames');

/**
 * Storage adapter (stub).
 * Thay thế bằng AWS S3 / GCS SDK thực tế trong production.
 */
const storageAdapter = {
  upload: async (file) => ({
    storageKey: `uploads/${Date.now()}_${file.originalname}`,
    storageUrl: `https://cdn.example.com/uploads/${Date.now()}_${file.originalname}`,
    previewUrl: file.mimetype.startsWith('image/')
      ? `https://cdn.example.com/previews/${Date.now()}_${file.originalname}`
      : null,
  }),
  delete: async (storageKey) => {
    // AWS: s3.deleteObject({ Bucket, Key: storageKey }).promise()
    console.log(`[storage] deleted ${storageKey}`);
  },
};

const isWorkspaceManager = (role) =>
  ['admin', 'manager'].includes(String(role || '').toLowerCase());

const getProjectRole = (project = {}, userId) => {
  if (!project || !userId) return null;
  const member = (project.members || []).find((item) => String(item.userId || '') === String(userId));
  return member ? String(member.role || '').toLowerCase() : null;
};

const canManageTaskAttachments = ({ userId, role }, project = {}) =>
  isWorkspaceManager(role) || getProjectRole(project, userId) === 'manager';

const assertTaskUploadPermission = async ({ userId, workspaceId, role }, body = {}) => {
  if (String(body.targetType || '').toLowerCase() !== 'task') return;

  const taskId = body.targetId;
  if (!taskId) throw new AppError('Missing task targetId', 400);

  const task = await taskRepo.findById(taskId);
  if (!task || String(task.workspaceId) !== String(workspaceId)) {
    throw new AppError('Task not found', 404);
  }

  const project = task.projectId ? await projectRepo.findById(task.projectId) : null;
  if (!project || String(project.workspaceId) !== String(workspaceId)) {
    throw new AppError('Project not found in this workspace', 404);
  }

  const isAssignee = String(task.assigneeId || '') === String(userId || '');
  if (!canManageTaskAttachments({ userId, role }, project) && !isAssignee) {
    throw new AppError('Forbidden: Only workspace admin/manager, project manager, or the assigned member can upload attachments to this task', 403);
  }
};

const uploadAttachment = async ({ userId, workspaceId, role }, file, body) => {
  if (!file) throw new AppError('No file provided', 400);
  await assertTaskUploadPermission({ userId, workspaceId, role }, body);

  const stored = await storageAdapter.upload(file);

  const attachment = await repo.create({
    filename:     stored.storageKey.split('/').pop(),
    originalName: file.originalname,
    mimeType:     file.mimetype,
    size:         file.size,
    storageKey:   stored.storageKey,
    storageUrl:   stored.storageUrl,
    previewUrl:   stored.previewUrl,
    uploadedBy:   userId,
    workspaceId,
    targetType:   body.targetType,
    targetId:     body.targetId,
  });

  eventBus.emit(EVENTS.ATTACHMENT_UPLOADED, {
    attachmentId: attachment._id,
    workspaceId, uploadedBy: userId,
    size: file.size,
    targetType: body.targetType, targetId: body.targetId,
  });

  return attachment;
};

const getAttachments = (targetId, targetType) =>
  repo.findByTarget(targetId, targetType);

const deleteAttachment = async ({ userId, role }, attachmentId) => {
  const att = await repo.findById(attachmentId);
  if (!att) throw new AppError('Attachment not found', 404);

  const isOwner = String(att.uploadedBy) === String(userId);
  if (!isOwner && role !== 'admin')
    throw new AppError('Forbidden', 403);

  await storageAdapter.delete(att.storageKey);
  await repo.deleteById(attachmentId);

  eventBus.emit(EVENTS.ATTACHMENT_DELETED, {
    attachmentId, workspaceId: att.workspaceId, size: att.size,
  });
};

const getWorkspaceStorageUsed = (workspaceId) =>
  repo.sumSizeByWorkspace(workspaceId);

module.exports = {
  uploadAttachment, getAttachments,
  deleteAttachment, getWorkspaceStorageUsed,
};
