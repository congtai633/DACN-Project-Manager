import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../api/client";

function asArray(payload, keys = []) {
  if (Array.isArray(payload)) return payload;
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function normalizeStatusRow(item) {
  return {
    status: item.status || item._id || item.name || item.label || "Unknown",
    count: Number(item.count ?? item.total ?? item.value ?? item.tasks ?? 0),
  };
}

function normalizeAssigneeRow(item) {
  const user = item.assignee || item.user || item.member || {};
  return {
    name:
      item.name ||
      item.fullName ||
      item.email ||
      user.fullName ||
      user.name ||
      user.email ||
      item.assigneeName ||
      "Unassigned",
    email: item.email || user.email || "",
    count: Number(item.count ?? item.total ?? item.value ?? item.tasks ?? 0),
  };
}

function normalizeOverdueRow(item) {
  return {
    id: item.id || item._id,
    title: item.title || item.name || "Untitled task",
    project: item.projectName || item.project?.name || item.project || "No project",
    dueDate: item.dueDate || item.deadline || item.endDate || null,
    assignee:
      item.assigneeName ||
      item.assignee?.fullName ||
      item.assignee?.name ||
      item.assignee?.email ||
      "Unassigned",
  };
}

function deriveFromTasks(tasksPayload) {
  const tasks = asArray(tasksPayload, ["tasks", "items"]);
  const statusMap = {};
  const assigneeMap = {};
  const now = new Date();

  tasks.forEach((task) => {
    const status = task.status || "Unknown";
    statusMap[status] = (statusMap[status] || 0) + 1;

    const assigneeName =
      task.assigneeName ||
      task.assignee?.fullName ||
      task.assignee?.name ||
      task.assignee?.email ||
      task.assignedTo?.fullName ||
      task.assignedTo?.name ||
      "Unassigned";
    assigneeMap[assigneeName] = (assigneeMap[assigneeName] || 0) + 1;
  });

  const overdue = tasks
    .filter((task) => {
      const due = task.dueDate || task.deadline || task.endDate;
      return due && new Date(due) < now && String(task.status || "").toLowerCase() !== "done";
    })
    .map(normalizeOverdueRow);

  return {
    byStatus: Object.entries(statusMap).map(([status, count]) => ({ status, count })),
    byAssignee: Object.entries(assigneeMap).map(([name, count]) => ({ name, count })),
    overdue,
    burndown: [],
  };
}

export const fetchAnalytics = createAsyncThunk("analytics/fetch", async () => {
  const [byStatusRaw, byAssigneeRaw, overdueRaw, burndownRaw] = await Promise.all([
    apiRequest("/api/core/analytics/tasks/by-status").catch(() => null),
    apiRequest("/api/core/analytics/tasks/by-assignee").catch(() => null),
    apiRequest("/api/core/analytics/tasks/overdue").catch(() => null),
    apiRequest("/api/core/analytics/burndown").catch(() => null),
  ]);

  const hasApiData = byStatusRaw || byAssigneeRaw || overdueRaw || burndownRaw;

  if (!hasApiData) {
    const tasksRaw = await apiRequest("/api/core/tasks").catch(() => []);
    return deriveFromTasks(tasksRaw);
  }

  const result = {
    byStatus: asArray(byStatusRaw, ["byStatus", "statuses", "tasks"]).map(normalizeStatusRow),
    byAssignee: asArray(byAssigneeRaw, ["byAssignee", "assignees", "users"]).map(normalizeAssigneeRow),
    overdue: asArray(overdueRaw, ["overdue", "tasks"]).map(normalizeOverdueRow),
    burndown: asArray(burndownRaw, ["burndown", "points", "items"]),
  };

  const isEmpty =
    !result.byStatus.length &&
    !result.byAssignee.length &&
    !result.overdue.length &&
    !result.burndown.length;

  if (isEmpty) {
    const tasksRaw = await apiRequest("/api/core/tasks").catch(() => []);
    return deriveFromTasks(tasksRaw);
  }

  return result;
});

const analyticsSlice = createSlice({
  name: "analytics",
  initialState: {
    byStatus: [],
    byAssignee: [],
    overdue: [],
    burndown: [],
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAnalytics.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAnalytics.fulfilled, (state, action) => {
        state.loading = false;
        state.byStatus = action.payload.byStatus || [];
        state.byAssignee = action.payload.byAssignee || [];
        state.overdue = action.payload.overdue || [];
        state.burndown = action.payload.burndown || [];
      })
      .addCase(fetchAnalytics.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export const selectAnalytics = (state) => state.analytics;
export default analyticsSlice.reducer;
