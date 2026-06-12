const eventBus = require('../../shared/events/eventBus');
const EVENTS   = require('../../shared/events/eventNames');
const { _createAndSend } = require('./notification.service');
const { NOTIFICATION_TYPE, NOTIFICATION_CHANNEL } = require('../../shared/interfaces/enums');
const UserLite = require('../project/user-lite.model'); // Import UserLite for sync

/**
 * Notification module là "người đưa tin" của core-service.
 * Lắng nghe event từ mọi module khác, quyết định có gửi thông báo không.
 * KHÔNG import service/repo của module khác.
 */
const register = () => {
  const send = (payload) =>
    _createAndSend(payload).catch((e) =>
      console.error('[notification.events] send error:', e.message)
    );

  // Task được gán cho user
  eventBus.on(EVENTS.TASK_ASSIGNED, ({ taskId, title, assigneeId, assignedBy, projectId }) => {
    if (String(assigneeId) === String(assignedBy)) return; // Tự gán thì không báo
    send({
      recipientId: assigneeId,
      workspaceId: null,       // sẽ được enrich nếu cần
      type:    NOTIFICATION_TYPE.TASK_ASSIGNED,
      title:   `You have been assigned to "${title}"`,
      body:    '',
      channels:[NOTIFICATION_CHANNEL.IN_APP, NOTIFICATION_CHANNEL.EMAIL],
      refType: 'task', refId: taskId,
    });
  });

  // Task đổi trạng thái → báo cho người tạo/assignee
  eventBus.on(EVENTS.TASK_STATUS_CHANGED, ({ taskId, title, changedBy, assigneeId, newStatus }) => {
    if (!assigneeId || String(assigneeId) === String(changedBy)) return;
    send({
      recipientId: assigneeId,
      workspaceId: null,
      type:    NOTIFICATION_TYPE.TASK_STATUS_CHANGED,
      title:   `Task "${title}" moved to ${newStatus}`,
      body:    '',
      channels:[NOTIFICATION_CHANNEL.IN_APP],
      refType: 'task', refId: taskId,
    });
  });

  // Ai đó @mention trong comment
  eventBus.on(EVENTS.MENTION_CREATED, ({ commentId, authorId, mentionedUserIds, targetType, targetId }) => {
    mentionedUserIds
      .filter((uid) => String(uid) !== String(authorId))
      .forEach((recipientId) =>
        send({
          recipientId,
          workspaceId: null,
          type:    NOTIFICATION_TYPE.COMMENT_MENTION,
          title:   'You were mentioned in a comment',
          body:    '',
          channels:[NOTIFICATION_CHANNEL.IN_APP, NOTIFICATION_CHANNEL.EMAIL],
          refType: targetType, refId: targetId,
        })
      );
  });

  // Project member added
  eventBus.on(EVENTS.PROJECT_MEMBER_ADDED, ({ projectId, memberId, addedBy }) => {
    if (String(memberId) === String(addedBy)) return;
    send({
      recipientId: memberId,
      workspaceId: null,
      type:    NOTIFICATION_TYPE.PROJECT_INVITE,
      title:   'You have been added to a project',
      channels:[NOTIFICATION_CHANNEL.IN_APP],
      refType: 'project', refId: projectId,
    });
  });

  // Project invite (email or user)
  eventBus.on(EVENTS.PROJECT_MEMBER_INVITED, ({ projectId, email, userId, inviteToken, projectName }) => {
    console.log(`[project invite] email=${email} project=${projectId} token=${inviteToken}`);
    if (!userId) return;
    send({
      recipientId: userId,
      workspaceId: null,
      type:    NOTIFICATION_TYPE.PROJECT_INVITE,
      title:   `Project invitation: ${projectName || 'New project'}`,
      body:    `Bạn được mời tham gia project. Token: ${inviteToken}`,
      channels:[NOTIFICATION_CHANNEL.IN_APP],
      refType: 'project', refId: projectId,
    });
  });

  // Project invite accepted
  eventBus.on(EVENTS.PROJECT_INVITE_ACCEPTED, ({ projectId, memberId }) => {
    send({
      recipientId: memberId,
      workspaceId: null,
      type:    NOTIFICATION_TYPE.PROJECT_INVITE,
      title:   'You accepted a project invitation',
      channels:[NOTIFICATION_CHANNEL.IN_APP],
      refType: 'project', refId: projectId,
    });
  });

  // User Sync Events
  eventBus.on(EVENTS.USER_CREATED, async (userData) => {
    try {
      await UserLite.create({
        _id: userData.id || userData._id,
        email: userData.email,
        fullName: userData.fullName,
        avatarUrl: userData.avatarUrl,
        isActive: userData.isActive !== false,
      });
      console.log(`[user sync] Created UserLite for ${userData.email}`);
    } catch (e) {
      console.error(`[user sync] Error creating UserLite: ${e.message}`);
    }
  });

  eventBus.on(EVENTS.USER_UPDATED, async (userData) => {
    try {
      const updateData = {};
      if (userData.email) updateData.email = userData.email;
      if (userData.fullName) updateData.fullName = userData.fullName;
      if (userData.avatarUrl !== undefined) updateData.avatarUrl = userData.avatarUrl;
      if (userData.isActive !== undefined) updateData.isActive = userData.isActive;
      
      await UserLite.findByIdAndUpdate(userData.id || userData._id, updateData, { upsert: true });
      console.log(`[user sync] Updated UserLite for ID ${userData.id || userData._id}`);
    } catch (e) {
      console.error(`[user sync] Error updating UserLite: ${e.message}`);
    }
  });

  console.log('[notification.events] registered');
};

module.exports = { register };
