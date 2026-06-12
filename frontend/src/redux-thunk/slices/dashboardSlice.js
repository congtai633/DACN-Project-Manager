import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../api/client";
import { getAuthIdentity, isStaleAuthRequest } from "../utils";

const initialState = {
  data: null,
  loading: false,
  error: null,
};

export const fetchDashboard = createAsyncThunk("dashboard/fetch", async (_, { getState, fulfillWithValue }) => {
  const startedIdentity = getAuthIdentity(getState());
  const [projectsData, tasksData, notificationsData] = await Promise.all([
    apiRequest("/api/core/projects").catch(() => []),
    apiRequest("/api/core/tasks").catch(() => []),
    apiRequest("/api/core/notifications").catch(() => []),
  ]);

  const projects = Array.isArray(projectsData) ? projectsData : projectsData?.projects || projectsData?.items || [];
  const tasks = Array.isArray(tasksData) ? tasksData : tasksData?.tasks || tasksData?.items || [];
  const notifications = Array.isArray(notificationsData) ? notificationsData : notificationsData?.notifications || notificationsData?.items || [];

  return fulfillWithValue({
    projectCount: projects.length,
    taskCount: tasks.length,
    notificationCount: notifications.length,
  }, {
    staleAuth: isStaleAuthRequest(getState, startedIdentity),
  });
});

const dashboardSlice = createSlice({
  name: "dashboard",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboard.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboard.fulfilled, (state, action) => {
        state.loading = false;
        if (action.meta.staleAuth) return;
        state.data = action.payload;
      })
      .addCase(fetchDashboard.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export const selectDashboard = (state) => state.dashboard.data;
export default dashboardSlice.reducer;
