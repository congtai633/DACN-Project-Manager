function formatDate(value) {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

export function getIdValue(value) {
  if (!value) return "";
  if (typeof value !== "object") return String(value);

  const direct =
    value.id ||
    value._id ||
    value.memberId ||
    value.accountId ||
    value.email ||
    "";
  if (direct) return String(direct);

  const nestedUserId = value.userId;
  if (nestedUserId && typeof nestedUserId === "object") {
    return getIdValue(nestedUserId);
  }
  if (nestedUserId) return String(nestedUserId);

  return "";
}

export function getAuthIdentity(state = {}) {
  const user = state.auth?.user || {};
  return String(user.id || user._id || user.userId || user.email || "").toLowerCase();
}

export function isStaleAuthRequest(getState, startedIdentity) {
  return getAuthIdentity(getState()) !== String(startedIdentity || "").toLowerCase();
}

function getMemberUser(member = {}) {
  if (member.userId && typeof member.userId === "object") return member.userId;
  return member.user || member.member || member.profile || member.account || {};
}

function normalizeStatus(status) {
  const value = String(status || "").toLowerCase();
  if (value === "done") return "Done";
  if (value === "in_progress" || value === "in progress" || value === "doing") return "In Progress";
  if (value === "in_review" || value === "review") return "Review";
  if (value === "cancelled" || value === "canceled") return "Cancelled";
  return "Todo";
}

function denormalizeStatus(status) {
  const value = String(status || "").toLowerCase();
  if (value === "done") return "done";
  if (value === "in progress" || value === "doing" || value === "in_progress") return "in_progress";
  if (value === "review" || value === "in_review") return "in_review";
  if (value === "cancelled" || value === "canceled") return "cancelled";
  return "todo";
}


function looksLikeObjectId(value) {
  return /^[a-f0-9]{24}$/i.test(String(value || ""));
}

function looksLikeEmail(value) {
  return String(value || "").includes("@");
}

function isGoodDisplayName(value) {
  const text = String(value || "").trim();
  return Boolean(text && text !== "Unknown user" && !looksLikeEmail(text) && !looksLikeObjectId(text));
}

function bestDisplayName(candidates = [], fallback = "Unknown user") {
  const good = candidates.find(isGoodDisplayName);
  return good || candidates.find((item) => String(item || "").trim()) || fallback;
}

function normalizeAssigneeLabel(task = {}) {
  const assignee = task.assignee && typeof task.assignee === "object" ? task.assignee : {};
  const name = bestDisplayName([
    task.assigneeName,
    assignee.fullName,
    assignee.name,
    assignee.displayName,
  ], "");
  if (name) return name;
  return task.assigneeEmail || assignee.email || (looksLikeObjectId(task.assigneeId) ? "Unassigned" : task.assignee) || "Unassigned";
}

function normalizePriority(priority) {
  const value = String(priority || "medium").toLowerCase();
  if (value === "high" || value === "urgent") return "High";
  if (value === "low") return "Low";
  return "Medium";
}

function denormalizePriority(priority) {
  const value = String(priority || "medium").toLowerCase();
  if (value === "high") return "high";
  if (value === "low") return "low";
  if (value === "urgent") return "urgent";
  return "medium";
}

export function normalizeProject(project = {}) {
  const id = project.id || project._id || project.projectId;
  const rawMembers = Array.isArray(project.members) ? project.members : [];
  const rawMemberDetails = Array.isArray(project.memberDetails) ? project.memberDetails : [];
  const objectMembers = rawMembers.filter((member) => member && typeof member === "object");
  const memberIdsFromMembers = rawMembers
    .map((member) => {
      if (!member) return null;
      if (typeof member === "object") return getIdValue(member.userId) || getIdValue(member);
      return member;
    })
    .filter(Boolean)
    .map(String);
  const memberIdsFromDetails = rawMemberDetails
    .map((member) => getIdValue(member?.userId) || getIdValue(member))
    .filter(Boolean)
    .map(String);
  const memberIds = Array.from(new Set([...memberIdsFromMembers, ...memberIdsFromDetails]));
  const memberDetails = [...rawMemberDetails, ...objectMembers].map((member) => {
    const user = getMemberUser(member);
    const memberId = getIdValue(member.userId) || getIdValue(member);
    const email = member.email || member.mail || user.email || user.mail || "";
    const fullName = bestDisplayName([
      member.fullName,
      member.name,
      member.displayName,
      user.fullName,
      user.name,
      user.displayName,
    ], email || "Unknown user");
    const projectRole = member.projectRole || member.memberRole || member.role || "member";
    return {
      ...member,
      id: memberId,
      userId: memberId,
      fullName,
      name: bestDisplayName([member.name, member.fullName, user.name, user.fullName], fullName),
      email,
      role: projectRole,
      projectRole,
      memberRole: projectRole,
    };
  });

  return {
    ...project,
    id,
    projectId: id,
    name: project.name || project.title || "Untitled Project",
    description: project.description || "",
    progress: Number(project.progress || project.completion || 0),
    status: project.status || "Planning",
    members: project.memberCount ?? (Array.isArray(project.memberDetails) ? project.memberDetails.length : Array.isArray(project.members) ? project.members.length : memberIds.length || Number(project.members || 0)),
    memberIds,
    memberDetails,
    invitations: project.memberInvitations || project.invitations || [],
    inviteStats: project.inviteStats || { invited: 0, accepted: 0, pending: 0 },
    taskStats: project.taskStats || null,
    deadline: formatDate(project.deadline || project.dueDate || project.endDate),
    dueDate: project.dueDate || project.deadline || project.endDate || null,
    workspaceId: project.workspaceId || project.workspace?._id || project.workspace?.id || project.workspace?.workspaceId || null,
    workspaceName: project.workspaceName || project.workspace?.name || project.workspace?.title || project.workspace?.workspaceName || "",
    workspace: project.workspace || null,
  };
}

export function normalizeTask(task = {}) {
  const id = task.id || task._id || task.taskId;
  const projectId = task.projectId || task.project?._id || task.project?.id;

  return {
    ...task,
    id,
    taskId: id,
    projectId,
    project: task.projectName || task.project?.name || task.project || "No project",
    title: task.title || task.name || "Untitled Task",
    status: normalizeStatus(task.status),
    priority: normalizePriority(task.priority),
    assignee: normalizeAssigneeLabel(task),
    assigneeName: normalizeAssigneeLabel(task) === "Unassigned" ? "" : normalizeAssigneeLabel(task),
    assigneeEmail: task.assigneeEmail || task.assignee?.email || "",
    assigneeId: task.assigneeId || task.assignee?._id || task.assignee?.id || task.assignee?.userId || null,
    deadline: formatDate(task.deadline || task.dueDate),
    dueDate: task.dueDate || task.deadline || null,
    description: task.description || "",
    subtasks: task.subtasks || [],
    comments: (task.comments || []).map(normalizeComment),
    attachments: normalizeAttachments(task.attachments || task.files || task.documents || []),
  };
}

export function normalizeAttachments(items = []) {
  const list = Array.isArray(items) ? items : [];
  return list.map((item) => ({
    ...item,
    id: item.id || item._id || item.attachmentId || item.fileId || `${item.name || item.filename || "file"}-${item.createdAt || Date.now()}`,
    name: item.name || item.filename || item.originalName || item.fileName || "Attachment",
    uri: item.uri || item.url || item.fileUrl || item.storageUrl || item.path || item.downloadUrl || item.viewUrl || null,
    url: item.url || item.fileUrl || item.storageUrl || item.uri || item.path || item.downloadUrl || item.viewUrl || null,
    downloadUrl: item.downloadUrl || item.downloadURL || item.url || item.fileUrl || item.storageUrl || item.path || null,
    viewUrl: item.viewUrl || item.previewUrl || item.url || item.fileUrl || item.storageUrl || item.path || item.downloadUrl || null,
    type: item.type || item.mimeType || item.mimetype || item.contentType || "application/octet-stream",
    size: item.size || item.sizeBytes || item.fileSize || null,
    createdAt: item.createdAt || item.uploadedAt || null,
  }));
}

export function normalizeComment(comment = {}) {
  const author = comment.author || comment.user || comment.createdBy || comment.owner || {};
  const authorName =
    comment.userName ||
    comment.authorName ||
    author.fullName ||
    author.name ||
    author.email ||
    comment.email ||
    "Người dùng";

  const rawReactions = comment.reactionCounts || comment.reactionsSummary || comment.reactionSummary || comment.reactions || {};
  const reactionCounts = {};
  if (Array.isArray(rawReactions)) {
    rawReactions.forEach((reaction) => {
      if (typeof reaction === "string") {
        reactionCounts[reaction] = (reactionCounts[reaction] || 0) + 1;
        return;
      }
      const emoji = reaction?.emoji || reaction?.type || reaction?.reaction;
      if (!emoji) return;
      reactionCounts[emoji] = Number(
        reaction.count ?? reaction.total ?? reaction.users?.length ?? reaction.userIds?.length ?? 1,
      );
    });
  } else if (rawReactions && typeof rawReactions === "object") {
    Object.entries(rawReactions).forEach(([emoji, value]) => {
      reactionCounts[emoji] = Number(
        typeof value === "number" ? value : value?.count ?? value?.total ?? value?.users?.length ?? 0,
      );
    });
  }

  const myReactions = comment.myReactions || comment.userReactions || comment.reactedEmojis || [];

  return {
    ...comment,
    id: comment.id || comment._id || comment.commentId || String(comment.createdAt || Date.now()),
    taskId: comment.taskId || comment.targetId || comment.task?._id || comment.task?.id || null,
    user: authorName,
    userId: comment.userId || comment.authorId || author._id || author.id || null,
    message: comment.message || comment.content || comment.text || "",
    createdAt: comment.createdAt || comment.created_at || comment.date || null,
    reactionCounts,
    myReactions: Array.isArray(myReactions) ? myReactions : [],
  };
}

export function normalizeNotification(item = {}) {
  return {
    ...item,
    id: item.id || item._id,
    title: item.title || "Notification",
    message: item.message || item.content || "",
    read: Boolean(item.read ?? item.isRead),
  };
}

export { denormalizeStatus, denormalizePriority, formatDate };
