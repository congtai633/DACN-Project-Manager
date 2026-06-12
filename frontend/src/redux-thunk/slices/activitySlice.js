import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../api/client";

function asArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.activities)) return payload.activities;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function normalizeActivity(item) {
  const actor = item.actor || item.user || item.createdBy || {};
  return {
    id: item.id || item._id || `${item.action || item.type}-${item.createdAt || Date.now()}`,
    action: item.action || item.type || item.event || "activity",
    message:
      item.message ||
      item.description ||
      item.title ||
      `${actor.fullName || actor.name || actor.email || "Someone"} ${item.action || item.type || "updated something"}`,
    actorName: actor.fullName || actor.name || actor.email || item.actorName || item.userName || "System",
    targetName: item.targetName || item.target?.name || item.task?.title || item.project?.name || "",
    targetType: item.targetType || item.entityType || item.module || "",
    createdAt: item.createdAt || item.timestamp || item.date || null,
  };
}

function makeFallbackActivities(tasksPayload, projectsPayload, notificationsPayload) {
  const tasks = asArray(tasksPayload).slice(0, 8).map((task, index) => ({
    id: `task-${task.id || task._id || index}`,
    action: "task",
    actorName: task.updatedBy?.fullName || task.createdBy?.fullName || "System",
    message: `Task: ${task.title || task.name || "Untitled task"} (${task.status || "No status"})`,
    targetName: task.projectName || task.project?.name || "Task",
    targetType: "Task",
    createdAt: task.updatedAt || task.createdAt || task.dueDate || null,
  }));

  const projects = asArray(projectsPayload).slice(0, 5).map((project, index) => ({
    id: `project-${project.id || project._id || index}`,
    action: "project",
    actorName: project.updatedBy?.fullName || project.createdBy?.fullName || "System",
    message: `Project: ${project.name || project.title || "Untitled project"} (${project.status || "No status"})`,
    targetName: project.name || project.title || "Project",
    targetType: "Project",
    createdAt: project.updatedAt || project.createdAt || null,
  }));

  const notifications = asArray(notificationsPayload).slice(0, 5).map((item, index) => ({
    id: `notification-${item.id || item._id || index}`,
    action: "notification",
    actorName: item.actorName || item.senderName || "System",
    message: item.message || item.title || "Notification",
    targetName: item.targetName || "Notification",
    targetType: "Notification",
    createdAt: item.createdAt || item.updatedAt || null,
  }));

  return [...tasks, ...projects, ...notifications].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

export const fetchActivities = createAsyncThunk("activities/fetch", async (params = {}) => {
  const { projectId, workspaceId } = params;

  let path = "/api/core/collaboration/activities";
  if (projectId) {
    path = `/api/core/collaboration/activities/project/${projectId}`;
  } else if (workspaceId) {
    path = `/api/core/collaboration/activities/workspace?workspaceId=${workspaceId}`;
  }

  let lastError = null;
  try {
    const response = await apiRequest(path);
    const rows = asArray(response).map(normalizeActivity);
    if (rows.length) return rows;
  } catch (error) {
    lastError = error;
  }

  const [tasksRaw, projectsRaw, notificationsRaw] = await Promise.all([
    apiRequest("/api/core/tasks").catch(() => []),
    apiRequest("/api/core/projects").catch(() => []),
    apiRequest("/api/core/notifications").catch(() => []),
  ]);

  const fallback = makeFallbackActivities(tasksRaw, projectsRaw, notificationsRaw);
  if (fallback.length) return fallback;

  if (lastError) throw lastError;
  return [];
});

const activitySlice = createSlice({
  name: "activities",
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchActivities.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchActivities.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload || [];
      })
      .addCase(fetchActivities.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export const selectActivities = (state) => state.activities;
export default activitySlice.reducer;
