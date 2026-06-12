import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../api/client";
import {
  denormalizePriority,
  denormalizeStatus,
  getAuthIdentity,
  isStaleAuthRequest,
  normalizeAttachments,
  normalizeComment,
  normalizeTask,
} from "../utils";

const initialState = {
  items: [],
  myTasks: [],
  selectedTask: null,
  loading: false,
  error: null,
};

async function requestWithFallback(paths, options = {}) {
  let lastError = null;
  for (const path of paths) {
    try {
      return await apiRequest(path, options);
    } catch (error) {
      lastError = error;
      console.log(`Comment endpoint failed: ${path}`, error?.message || error);
    }
  }
  throw lastError || new Error("Không gọi được API comment");
}

function getTaskFromState(state, taskId) {
  const id = String(taskId || "");
  const allTasks = [
    ...(state.tasks?.items || []),
    ...(state.tasks?.myTasks || []),
    state.tasks?.selectedTask,
  ].filter(Boolean);
  return allTasks.find((task) => String(task.id || task._id || task.taskId) === id) || null;
}

function pickAllowedTaskFields(payload = {}, allowedFields = []) {
  return allowedFields.reduce((body, field) => {
    if (payload[field] !== undefined) body[field] = payload[field];
    return body;
  }, {});
}

function buildCreateTaskBody(payload = {}) {
  const body = pickAllowedTaskFields(payload, [
    "title",
    "description",
    "projectId",
    "assigneeId",
    "parentTaskId",
    "dueDate",
    "startDate",
    "estimatedMinutes",
    "tags",
  ]);

  body.priority = denormalizePriority(payload.priority);
  if (!Array.isArray(body.tags)) body.tags = [];
  if (body.estimatedMinutes === undefined) body.estimatedMinutes = 0;
  return body;
}

function buildUpdateTaskBody(payload = {}) {
  const body = pickAllowedTaskFields(payload, [
    "title",
    "description",
    "dueDate",
    "startDate",
    "estimatedMinutes",
    "tags",
  ]);

  if (payload.priority) body.priority = denormalizePriority(payload.priority);
  return body;
}

function workspaceHeaders(workspaceId) {
  return workspaceId ? { "x-workspace-id": workspaceId } : undefined;
}

function parseTaskInput(input) {
  if (input && typeof input === "object") {
    return {
      taskId: input.taskId || input.id,
      workspaceId: input.workspaceId,
    };
  }
  return { taskId: input, workspaceId: undefined };
}

function buildLocalComment(taskId, message, user) {
  const now = new Date().toISOString();
  return normalizeComment({
    id: `local-${Date.now()}`,
    taskId,
    message,
    content: message,
    createdAt: now,
    user: {
      id: user?.id || user?._id,
      fullName: user?.fullName || user?.name || user?.email || "Bạn",
      email: user?.email,
    },
    userId: user?.id || user?._id,
    userName: user?.fullName || user?.name || user?.email || "Bạn",
  });
}

async function normalizeTasksWithProjects(data) {
  const list = Array.isArray(data) ? data : data?.tasks || data?.items || [];
  let projects = [];
  try {
    const projectData = await apiRequest("/api/core/projects");
    projects = Array.isArray(projectData) ? projectData : projectData?.projects || projectData?.items || [];
  } catch {
    projects = [];
  }

  const projectMap = {};
  const memberById = {};

  projects.forEach((project) => {
    const projectId = project.id || project._id || project.projectId;
    const workspaceId = project.workspaceId || project.workspace?._id || project.workspace?.id || project.workspace?.workspaceId || null;
    if (projectId) {
      projectMap[String(projectId)] = {
        name: project.name || project.title || "No project",
        workspaceId,
      };
    }

    const projectMembers = [
      ...(Array.isArray(project.memberDetails) ? project.memberDetails : []),
      ...(Array.isArray(project.members) ? project.members : []),
    ];

    projectMembers.forEach((member) => {
      if (!member || typeof member !== "object") return;
      const user = member.user || member.member || member.profile || member.account || {};
      const id = member.id || member._id || member.userId || member.memberId || user.id || user._id || user.userId;
      if (!id) return;
      memberById[String(id)] = {
        id,
        userId: id,
        fullName: member.fullName || member.name || member.displayName || user.fullName || user.name || user.displayName || member.email || user.email || "",
        name: member.fullName || member.name || member.displayName || user.fullName || user.name || user.displayName || member.email || user.email || "",
        email: member.email || user.email || "",
      };
    });
  });

  return list.map((task) => {
    const projectId = task.projectId || task.project?._id || task.project?.id;
    const assigneeId = task.assigneeId || task.assignee?._id || task.assignee?.id;
    const assigneeInfo = assigneeId ? memberById[String(assigneeId)] : null;

    return normalizeTask({
      ...task,
      projectName: task.projectName || task.project?.name || projectMap[String(projectId)]?.name,
      workspaceId: task.workspaceId || task.project?.workspaceId || projectMap[String(projectId)]?.workspaceId || task.workspace?._id || task.workspace?.id || null,
      ...(assigneeInfo
        ? {
            assignee: task.assignee && typeof task.assignee === "object" ? { ...assigneeInfo, ...task.assignee } : assigneeInfo,
            assigneeName: task.assigneeName || assigneeInfo.fullName || assigneeInfo.name || assigneeInfo.email,
            assigneeEmail: task.assigneeEmail || assigneeInfo.email,
          }
        : {}),
    });
  });
}

export const fetchTasks = createAsyncThunk("tasks/fetchTasks", async (projectId, { getState, fulfillWithValue }) => {
  const startedIdentity = getAuthIdentity(getState());
  const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
  const data = await apiRequest(`/api/core/tasks${query}`);
  const tasks = await normalizeTasksWithProjects(data);
  return fulfillWithValue(tasks, {
    staleAuth: isStaleAuthRequest(getState, startedIdentity),
  });
});

export const fetchMyTasks = createAsyncThunk("tasks/fetchMyTasks", async (_, { getState, fulfillWithValue }) => {
  const startedIdentity = getAuthIdentity(getState());
  const data = await apiRequest("/api/core/tasks/mine");
  const tasks = await normalizeTasksWithProjects(data);
  return fulfillWithValue(tasks, {
    staleAuth: isStaleAuthRequest(getState, startedIdentity),
  });
});

export const createTaskThunk = createAsyncThunk("tasks/createTask", async (payload) => {
  const requestedStatus = denormalizeStatus(payload.status || "todo");
  const body = buildCreateTaskBody(payload);
  const data = await apiRequest("/api/core/tasks", {
    method: "POST",
    headers: payload.workspaceId ? { "x-workspace-id": payload.workspaceId } : undefined,
    body: JSON.stringify(body),
  });
  let taskData = data?.task || data;
  const taskId = taskData?.id || taskData?._id || taskData?.taskId;

  if (taskId && requestedStatus && requestedStatus !== denormalizeStatus(taskData?.status || "todo")) {
    const statusData = await apiRequest(`/api/core/tasks/${taskId}/status`, {
      method: "PATCH",
      headers: payload.workspaceId ? { "x-workspace-id": payload.workspaceId } : undefined,
      body: JSON.stringify({ status: requestedStatus }),
    });
    taskData = statusData?.task || statusData;
  }

  return normalizeTask({
    ...taskData,
    ...(payload.assigneeId && !taskData?.assigneeName
      ? {
          assigneeId: payload.assigneeId,
          assigneeName: payload.assigneeName || "",
          assigneeEmail: payload.assigneeEmail || "",
          assignee: {
            id: payload.assigneeId,
            userId: payload.assigneeId,
            fullName: payload.assigneeName || payload.assigneeEmail || "",
            name: payload.assigneeName || payload.assigneeEmail || "",
            email: payload.assigneeEmail || "",
          },
        }
      : {}),
  });
});

export const updateTaskThunk = createAsyncThunk(
  "tasks/updateTask",
  async ({ id, workspaceId, ...payload }) => {
    const body = buildUpdateTaskBody(payload);
    let taskData = null;

    if (Object.keys(body).length > 0) {
      const data = await apiRequest(`/api/core/tasks/${id}`, {
        method: "PUT",
        headers: workspaceHeaders(workspaceId),
        body: JSON.stringify(body),
      });
      taskData = data?.task || data;
    }

    if (payload.status) {
      const statusData = await apiRequest(`/api/core/tasks/${id}/status`, {
        method: "PATCH",
        headers: workspaceHeaders(workspaceId),
        body: JSON.stringify({ status: denormalizeStatus(payload.status) }),
      });
      taskData = statusData?.task || statusData;
    }

    return normalizeTask(taskData || { id, ...payload });
  },
);

export const updateTaskStatusThunk = createAsyncThunk(
  "tasks/updateStatus",
  async ({ id, workspaceId, status }) => {
    const data = await apiRequest(`/api/core/tasks/${id}/status`, {
      method: "PATCH",
      headers: workspaceHeaders(workspaceId),
      body: JSON.stringify({ status: denormalizeStatus(status) }),
    });
    return normalizeTask(data?.task || data);
  },
);


export const assignTaskThunk = createAsyncThunk(
  "tasks/assignTask",
  async ({ id, workspaceId, assigneeId, member }, { getState }) => {
    if (!assigneeId) {
      throw new Error("Backend yêu cầu assigneeId hợp lệ để phân công task.");
    }

    const currentTask = getTaskFromState(getState(), id) || {};

    const data = await apiRequest(`/api/core/tasks/${id}/assign`, {
      method: "PATCH",
      headers: workspaceHeaders(workspaceId),
      body: JSON.stringify({ assigneeId }),
    });

    const taskData = data?.task || data?.data?.task || data?.data || data || {};
    const memberName = member?.fullName || member?.name || member?.displayName || member?.email || "";
    return normalizeTask({
      ...currentTask,
      ...taskData,
      id: taskData.id || taskData._id || currentTask.id || id,
      assigneeId,
      ...(assigneeId
        ? {
            assignee: member || taskData.assignee || currentTask.assignee,
            assigneeName: taskData.assigneeName || memberName || currentTask.assigneeName,
            assigneeEmail: taskData.assigneeEmail || member?.email || currentTask.assigneeEmail || "",
          }
        : { assignee: null, assigneeName: "", assigneeEmail: "" }),
    });
  },
);

const COMMENT_TARGET_TYPES = ["task"];

function getCommentListFromResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.comments)) return data.comments;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

export const fetchTaskCommentsThunk = createAsyncThunk(
  "tasks/fetchComments",
  async (input, { getState }) => {
    const { taskId, workspaceId } = parseTaskInput(input);
    let lastError = null;

    for (const targetType of COMMENT_TARGET_TYPES) {
      try {
        const query = `targetId=${encodeURIComponent(taskId)}&targetType=${encodeURIComponent(targetType)}`;
        const data = await apiRequest(`/api/core/collaboration/comments?${query}`, {
          headers: workspaceHeaders(workspaceId),
        });
        const list = getCommentListFromResponse(data);
        return { taskId, comments: list.map(normalizeComment) };
      } catch (error) {
        lastError = error;
        console.log(`Fetch comments failed with targetType=${targetType}:`, error?.message || error);
      }
    }

    // Fallback cũ, phòng trường hợp backend đang chạy version cũ.
    try {
      const data = await requestWithFallback([
        `/api/core/tasks/${taskId}/comments`,
        `/api/core/tasks/${taskId}/comment`,
        `/api/core/comments?taskId=${encodeURIComponent(taskId)}`,
        `/api/core/comments/task/${encodeURIComponent(taskId)}`,
      ], { headers: workspaceHeaders(workspaceId) });
      const list = getCommentListFromResponse(data);
      return { taskId, comments: list.map(normalizeComment) };
    } catch {
      const task = getTaskFromState(getState(), taskId);
      console.log("Fetch task comments error:", lastError?.message || lastError);
      return { taskId, comments: (task?.comments || []).map(normalizeComment) };
    }
  },
);

export const addTaskCommentThunk = createAsyncThunk(
  "tasks/addComment",
  async ({ taskId, workspaceId, message }, { getState }) => {
    const cleanMessage = String(message || "").trim();
    const user = getState().auth?.user;
    let lastError = null;

    for (const targetType of COMMENT_TARGET_TYPES) {
      try {
        const data = await apiRequest(`/api/core/collaboration/comments`, {
          method: "POST",
          headers: workspaceHeaders(workspaceId),
          body: JSON.stringify({
            targetId: taskId,
            targetType,
            content: cleanMessage,
          }),
        });

        const saved = data?.comment || data?.data?.comment || data?.data || data;
        return {
          taskId,
          comment: normalizeComment({
            ...saved,
            targetId: saved?.targetId || taskId,
            targetType: saved?.targetType || targetType,
            message: saved?.message || saved?.content || cleanMessage,
            content: saved?.content || saved?.message || cleanMessage,
            user: saved?.user || saved?.author || user,
            userId: saved?.userId || saved?.authorId || user?.id || user?._id,
            userName: saved?.userName || user?.fullName || user?.name || user?.email || "Bạn",
          }),
        };
      } catch (error) {
        lastError = error;
        console.log(`Add comment failed with targetType=${targetType}:`, error?.message || error);
      }
    }

    throw lastError || new Error("Không gửi được comment");

    // Fallback cũ, phòng trường hợp backend đang chạy version cũ.
    try {
      const data = await requestWithFallback([
        `/api/core/tasks/${taskId}/comments`,
        `/api/core/tasks/${taskId}/comment`,
        `/api/core/comments`,
      ], {
        method: "POST",
        headers: workspaceHeaders(workspaceId),
        body: JSON.stringify({
          taskId,
          targetId: taskId,
          targetType: "task",
          content: cleanMessage,
        }),
      });
      return { taskId, comment: normalizeComment(data?.comment || data) };
    } catch {
      const task = getTaskFromState(getState(), taskId);
      const comment = buildLocalComment(taskId, cleanMessage, user);
      const nextComments = [...(task?.comments || []), comment];

      try {
        const data = await apiRequest(`/api/core/tasks/${taskId}`, {
          method: "PUT",
          headers: workspaceHeaders(workspaceId),
          body: JSON.stringify({
            comments: nextComments.map((item) => ({
              id: item.id,
              message: item.message,
              content: item.message,
              createdAt: item.createdAt,
              userId: item.userId,
              userName: item.user,
            })),
          }),
        });

        const updatedTask = normalizeTask(data?.task || data || {});
        const savedComments = updatedTask.comments?.length ? updatedTask.comments : nextComments;
        return {
          taskId,
          comment: savedComments[savedComments.length - 1] || comment,
          comments: savedComments.map(normalizeComment),
        };
      } catch {
        throw lastError || new Error("Không gửi được comment");
      }
    }
  },
);



export const updateTaskCommentThunk = createAsyncThunk(
  "tasks/updateComment",
  async ({ taskId, workspaceId, commentId, message }) => {
    const cleanMessage = String(message || "").trim();
    const data = await requestWithFallback([
      `/api/core/collaboration/comments/${encodeURIComponent(commentId)}`,
      `/api/core/comments/${encodeURIComponent(commentId)}`,
      `/api/core/tasks/${encodeURIComponent(taskId)}/comments/${encodeURIComponent(commentId)}`,
    ], {
      method: "PUT",
      headers: workspaceHeaders(workspaceId),
      body: JSON.stringify({
        content: cleanMessage,
      }),
    });

    const saved = data?.comment || data?.data?.comment || data?.data || data;
    return {
      taskId,
      commentId,
      comment: normalizeComment({
        ...saved,
        id: saved?.id || saved?._id || commentId,
        message: saved?.message || saved?.content || cleanMessage,
        content: saved?.content || saved?.message || cleanMessage,
      }),
    };
  },
);

export const deleteTaskCommentThunk = createAsyncThunk(
  "tasks/deleteComment",
  async ({ taskId, workspaceId, commentId }) => {
    await requestWithFallback([
      `/api/core/collaboration/comments/${encodeURIComponent(commentId)}`,
      `/api/core/comments/${encodeURIComponent(commentId)}`,
      `/api/core/tasks/${encodeURIComponent(taskId)}/comments/${encodeURIComponent(commentId)}`,
    ], { method: "DELETE", headers: workspaceHeaders(workspaceId) });
    return { taskId, commentId };
  },
);

export const toggleTaskCommentReactionThunk = createAsyncThunk(
  "tasks/toggleCommentReaction",
  async ({ taskId, workspaceId, commentId, emoji, reacted }) => {
    const method = reacted ? "DELETE" : "POST";
    const encodedCommentId = encodeURIComponent(commentId);
    const encodedEmoji = encodeURIComponent(emoji);

    const data = reacted
      ? await requestWithFallback([
          `/api/core/collaboration/comments/${encodedCommentId}/reactions/${encodedEmoji}`,
          `/api/core/comments/${encodedCommentId}/reactions/${encodedEmoji}`,
        ], { method, headers: workspaceHeaders(workspaceId) })
      : await requestWithFallback([
          `/api/core/collaboration/comments/${encodedCommentId}/reactions`,
          `/api/core/comments/${encodedCommentId}/reactions`,
        ], {
          method,
          headers: workspaceHeaders(workspaceId),
          body: JSON.stringify({ emoji }),
        });

    const saved = data?.comment || data?.data?.comment || data?.data || null;
    return {
      taskId,
      commentId,
      emoji,
      reacted,
      comment: saved ? normalizeComment({ ...saved, id: saved.id || saved._id || commentId }) : null,
    };
  },
);

const ATTACHMENT_TARGET_TYPES = ["task"];

function getAttachmentListFromResponse(data) {
  return Array.isArray(data) ? data : data?.attachments || data?.items || data?.files || data?.data || [];
}

export const fetchTaskAttachmentsThunk = createAsyncThunk(
  "tasks/fetchAttachments",
  async (input) => {
    const { taskId, workspaceId } = parseTaskInput(input);
    let lastError = null;
    let firstSuccessfulEmpty = null;

    for (const targetType of ATTACHMENT_TARGET_TYPES) {
      try {
        const query = `?targetId=${encodeURIComponent(taskId)}&targetType=${encodeURIComponent(targetType)}`;
        const data = await apiRequest(`/api/core/attachments${query}`, {
          headers: workspaceHeaders(workspaceId),
        });
        const list = normalizeAttachments(getAttachmentListFromResponse(data));
        console.log("Fetch attachments result:", { taskId, targetType, count: list.length, data });

        if (list.length > 0) {
          return { taskId, attachments: list, targetType, preserveIfEmpty: false };
        }

        if (!firstSuccessfulEmpty) {
          firstSuccessfulEmpty = { taskId, attachments: [], targetType, preserveIfEmpty: true };
        }
      } catch (error) {
        lastError = error;
        console.log("Fetch attachments failed:", targetType, error?.message || error);
      }
    }

    if (firstSuccessfulEmpty) return firstSuccessfulEmpty;
    throw lastError || new Error("Không tải được danh sách file đính kèm");
  },
);

export const uploadTaskAttachmentThunk = createAsyncThunk(
  "tasks/uploadAttachment",
  async ({ taskId, workspaceId, file }) => {
    const localAttachment = normalizeAttachments([
      {
        id: `local-${Date.now()}`,
        name: file.name || file.fileName || "Attachment",
        uri: file.uri,
        url: file.uri,
        type: file.mimeType || file.type || "application/octet-stream",
        size: file.size || file.fileSize || null,
        createdAt: new Date().toISOString(),
      },
    ])[0];

    const formData = new FormData();
    formData.append("file", {
      uri: file.uri,
      name: file.name || file.fileName || "attachment",
      type: file.mimeType || file.type || "application/octet-stream",
    });
    formData.append("targetType", "task");
    formData.append("targetId", String(taskId));

    const data = await apiRequest("/api/core/attachments", {
      method: "POST",
      headers: workspaceHeaders(workspaceId),
      body: formData,
    });

    console.log("Upload attachment response:", data);
    const uploaded = normalizeAttachments([data?.attachment || data?.file || data])[0];
    return {
      taskId,
      attachment: { ...localAttachment, ...(uploaded || {}), id: uploaded?.id || localAttachment.id },
    };
  },
);

export const deleteTaskAttachmentThunk = createAsyncThunk(
  "tasks/deleteAttachment",
  async ({ taskId, workspaceId, attachmentId }) => {
    await requestWithFallback([
      `/api/core/attachments/${encodeURIComponent(attachmentId)}`,
      `/api/core/attachments?attachmentId=${encodeURIComponent(attachmentId)}`,
    ], { method: "DELETE", headers: workspaceHeaders(workspaceId) });
    return { taskId, attachmentId };
  },
);

export const deleteTaskThunk = createAsyncThunk(
  "tasks/deleteTask",
  async (input) => {
    const id = typeof input === "object" ? input.id || input.taskId : input;
    const workspaceId = typeof input === "object" ? input.workspaceId : undefined;
    await apiRequest(`/api/core/tasks/${id}`, {
      method: "DELETE",
      headers: workspaceHeaders(workspaceId),
    });
    return id;
  },
);

const taskSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    addLocalTask: (state, action) => {
      const task = normalizeTask(action.payload);
      state.items.unshift(task);
      state.myTasks.unshift(task);
    },
    clearTasks: (state) => {
      state.items = [];
      state.myTasks = [];
      state.selectedTask = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    const replaceTask = (list, payload) =>
      list.map((task) => (task.id === payload.id ? payload : task));

    builder
      .addCase(fetchTasks.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.loading = false;
        if (action.meta.staleAuth) return;
        state.items = action.payload;
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
        state.items = [];
      })
      .addCase(fetchMyTasks.fulfilled, (state, action) => {
        if (action.meta.staleAuth) return;
        state.myTasks = action.payload;
      })
      .addCase(fetchMyTasks.rejected, (state) => {
        state.myTasks = [];
      })
      .addCase(createTaskThunk.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
        state.myTasks.unshift(action.payload);
      })
      .addCase(updateTaskThunk.fulfilled, (state, action) => {
        state.items = replaceTask(state.items, action.payload);
        state.myTasks = replaceTask(state.myTasks, action.payload);
        if (state.selectedTask?.id === action.payload.id) {
          state.selectedTask = action.payload;
        }
      })
      .addCase(assignTaskThunk.fulfilled, (state, action) => {
        state.items = replaceTask(state.items, action.payload);
        state.myTasks = replaceTask(state.myTasks, action.payload);
        if (state.selectedTask?.id === action.payload.id) state.selectedTask = action.payload;
      })
      .addCase(updateTaskStatusThunk.fulfilled, (state, action) => {
        state.items = replaceTask(state.items, action.payload);
        state.myTasks = replaceTask(state.myTasks, action.payload);
        if (state.selectedTask?.id === action.payload.id) {
          state.selectedTask = action.payload;
        }
      })

      .addCase(fetchTaskCommentsThunk.fulfilled, (state, action) => {
        const { taskId, comments } = action.payload;
        state.items = state.items.map((task) =>
          task.id === taskId ? { ...task, comments } : task,
        );
        state.myTasks = state.myTasks.map((task) =>
          task.id === taskId ? { ...task, comments } : task,
        );
        if (state.selectedTask?.id === taskId) {
          state.selectedTask = { ...state.selectedTask, comments };
        }
      })
      .addCase(addTaskCommentThunk.fulfilled, (state, action) => {
        const { taskId, comment, comments } = action.payload;
        const updateComments = (task) => {
          if (task.id !== taskId) return task;
          if (Array.isArray(comments)) return { ...task, comments };
          const exists = (task.comments || []).some((item) => item.id === comment.id);
          return { ...task, comments: exists ? task.comments : [...(task.comments || []), comment] };
        };
        state.items = state.items.map(updateComments);
        state.myTasks = state.myTasks.map(updateComments);
        if (state.selectedTask?.id === taskId) {
          state.selectedTask = updateComments(state.selectedTask);
        }
      })
      .addCase(updateTaskCommentThunk.fulfilled, (state, action) => {
        const { taskId, commentId, comment } = action.payload;
        const updateComments = (task) => {
          if (task.id !== taskId) return task;
          return {
            ...task,
            comments: (task.comments || []).map((item) =>
              item.id === commentId ? { ...item, ...comment } : item,
            ),
          };
        };
        state.items = state.items.map(updateComments);
        state.myTasks = state.myTasks.map(updateComments);
        if (state.selectedTask?.id === taskId) state.selectedTask = updateComments(state.selectedTask);
      })
      .addCase(deleteTaskCommentThunk.fulfilled, (state, action) => {
        const { taskId, commentId } = action.payload;
        const updateComments = (task) =>
          task.id === taskId
            ? { ...task, comments: (task.comments || []).filter((item) => item.id !== commentId) }
            : task;
        state.items = state.items.map(updateComments);
        state.myTasks = state.myTasks.map(updateComments);
        if (state.selectedTask?.id === taskId) state.selectedTask = updateComments(state.selectedTask);
      })
      .addCase(toggleTaskCommentReactionThunk.fulfilled, (state, action) => {
        const { taskId, commentId, emoji, reacted, comment } = action.payload;
        const updateComments = (task) => {
          if (task.id !== taskId) return task;
          return {
            ...task,
            comments: (task.comments || []).map((item) => {
              if (item.id !== commentId) return item;
              if (comment) return { ...item, ...comment };
              const reactionCounts = { ...(item.reactionCounts || {}) };
              const myReactions = Array.isArray(item.myReactions) ? [...item.myReactions] : [];
              const hasLocalReaction = myReactions.includes(emoji);
              const shouldRemove = reacted || hasLocalReaction;
              reactionCounts[emoji] = Math.max(0, Number(reactionCounts[emoji] || 0) + (shouldRemove ? -1 : 1));
              const nextMyReactions = shouldRemove
                ? myReactions.filter((value) => value !== emoji)
                : Array.from(new Set([...myReactions, emoji]));
              return { ...item, reactionCounts, myReactions: nextMyReactions };
            }),
          };
        };
        state.items = state.items.map(updateComments);
        state.myTasks = state.myTasks.map(updateComments);
        if (state.selectedTask?.id === taskId) state.selectedTask = updateComments(state.selectedTask);
      })

      .addCase(fetchTaskAttachmentsThunk.fulfilled, (state, action) => {
        const { taskId, attachments, preserveIfEmpty } = action.payload;
        const updateAttachments = (task) => {
          if (task.id !== taskId) return task;
          const current = task.attachments || [];
          if (preserveIfEmpty && attachments.length === 0 && current.length > 0) {
            return task;
          }
          return { ...task, attachments };
        };
        state.items = state.items.map(updateAttachments);
        state.myTasks = state.myTasks.map(updateAttachments);
        if (state.selectedTask?.id === taskId) {
          state.selectedTask = updateAttachments(state.selectedTask);
        }
      })

      .addCase(uploadTaskAttachmentThunk.fulfilled, (state, action) => {
        const { taskId, attachment, attachments } = action.payload;
        const updateAttachments = (task) => {
          if (task.id !== taskId) return task;
          if (Array.isArray(attachments)) return { ...task, attachments };
          const exists = (task.attachments || []).some((item) => item.id === attachment.id);
          return { ...task, attachments: exists ? task.attachments : [...(task.attachments || []), attachment] };
        };
        state.items = state.items.map(updateAttachments);
        state.myTasks = state.myTasks.map(updateAttachments);
        if (state.selectedTask?.id === taskId) {
          state.selectedTask = updateAttachments(state.selectedTask);
        }
      })
      .addCase(deleteTaskAttachmentThunk.fulfilled, (state, action) => {
        const { taskId, attachmentId } = action.payload;
        const updateAttachments = (task) =>
          task.id === taskId
            ? { ...task, attachments: (task.attachments || []).filter((item) => item.id !== attachmentId) }
            : task;
        state.items = state.items.map(updateAttachments);
        state.myTasks = state.myTasks.map(updateAttachments);
        if (state.selectedTask?.id === taskId) {
          state.selectedTask = updateAttachments(state.selectedTask);
        }
      })
      .addCase(deleteTaskThunk.fulfilled, (state, action) => {
        state.items = state.items.filter((task) => task.id !== action.payload);
        state.myTasks = state.myTasks.filter((task) => task.id !== action.payload);
        if (state.selectedTask?.id === action.payload) {
          state.selectedTask = null;
        }
      });
  },
});

export const { addLocalTask, clearTasks } = taskSlice.actions;
export const selectTasks = (state) => state.tasks.items;
export const selectMyTasks = (state) => state.tasks.myTasks;
export const selectTasksLoading = (state) => state.tasks.loading;
export const selectTasksError = (state) => state.tasks.error;
export default taskSlice.reducer;
