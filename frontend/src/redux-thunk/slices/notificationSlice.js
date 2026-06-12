import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../api/client";
import { getAuthIdentity, isStaleAuthRequest, normalizeNotification } from "../utils";

const initialState = {
  items: [],
  loading: false,
  error: null,
};

function getList(data, keys = []) {
  if (Array.isArray(data)) return data;
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return data?.data && Array.isArray(data.data) ? data.data : [];
}



function getInviteId(invite = {}) {
  return invite.id || invite._id || invite.invitationId || invite.inviteId || invite.token || invite.inviteToken;
}

function getInviteToken(invite = {}) {
  return invite.inviteToken || invite.token || invite.invitationToken || invite.code || "";
}

function normalizeProjectInvite(invite = {}) {
  const id = getInviteId(invite);
  const projectName = invite.projectName || invite.project?.name || invite.project?.title || "Project";
  return {
    id: `project-invite-${id}`,
    rawId: id,
    title: "Project invitation",
    message: `Bạn được mời tham gia project: ${projectName}`,
    read: false,
    isProjectInvite: true,
    inviteToken: getInviteToken(invite),
    projectId: invite.projectId || invite.project?.id || invite.project?._id,
  };
}

function normalizeWorkspaceInvite(invite = {}) {
  const id = getInviteId(invite);
  const workspaceName = invite.workspaceName || invite.workspace?.name || invite.workspace?.title || "Workspace";
  const inviterName = invite.inviterName || invite.invitedByName || invite.createdByName || invite.inviter?.fullName || invite.inviter?.name;
  return {
    id: `workspace-invite-${id}`,
    rawId: id,
    title: "Workspace invitation",
    message: inviterName
      ? `${inviterName} mời bạn tham gia workspace: ${workspaceName}`
      : `Bạn được mời tham gia workspace: ${workspaceName}`,
    read: false,
    isWorkspaceInvite: true,
    inviteToken: getInviteToken(invite),
    workspaceId: invite.workspaceId || invite.workspace?.id || invite.workspace?._id,
  };
}

export const fetchNotifications = createAsyncThunk("notifications/fetch", async (_, { getState, fulfillWithValue }) => {
  const startedIdentity = getAuthIdentity(getState());
  const [notificationsData, projectInvitationsData, workspaceInvitationsData] = await Promise.all([
    apiRequest("/api/core/notifications").catch(() => []),
    apiRequest("/api/core/projects/invitations/my").catch(() => []),
    apiRequest("/api/iam/workspaces/invitations/my").catch(() => []),
  ]);

  const notifications = getList(notificationsData, ["notifications", "items"]);
  const projectInvitations = getList(projectInvitationsData, ["invitations", "items", "workspaceInvitations"]);
  const workspaceInvitations = getList(workspaceInvitationsData, ["invitations", "items", "workspaceInvitations"]);

  const projectInviteNotifications = projectInvitations.map(normalizeProjectInvite);
  const workspaceInviteNotifications = workspaceInvitations.map(normalizeWorkspaceInvite);

  return fulfillWithValue([
    ...workspaceInviteNotifications,
    ...projectInviteNotifications,
    ...notifications.map(normalizeNotification),
  ], {
    staleAuth: isStaleAuthRequest(getState, startedIdentity),
  });
});

export const acceptProjectInvitationFromNotification = createAsyncThunk(
  "notifications/acceptProjectInvite",
  async ({ id, rawId, inviteToken }) => {
    await apiRequest("/api/core/projects/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token: inviteToken, inviteToken, invitationId: rawId }),
    });
    return id;
  },
);

export const declineProjectInvitationFromNotification = createAsyncThunk(
  "notifications/declineProjectInvite",
  async ({ id, rawId, inviteToken }) => {
    await apiRequest("/api/core/projects/invitations/decline", {
      method: "POST",
      body: JSON.stringify({ token: inviteToken, inviteToken, invitationId: rawId }),
    });
    return id;
  },
);

export const acceptWorkspaceInvitationFromNotification = createAsyncThunk(
  "notifications/acceptWorkspaceInvite",
  async ({ id, rawId, inviteToken, workspaceId }) => {
    const data = await apiRequest("/api/iam/workspaces/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token: inviteToken, inviteToken, invitationId: rawId, workspaceId }),
    });
    const workspace = data?.workspace || data || {};
    return {
      id,
      workspaceId: workspace.id || workspace._id || workspace.workspaceId || workspaceId,
      workspace,
    };
  },
);

export const declineWorkspaceInvitationFromNotification = createAsyncThunk(
  "notifications/declineWorkspaceInvite",
  async ({ id, rawId, inviteToken, workspaceId }) => {
    await apiRequest("/api/iam/workspaces/invitations/decline", {
      method: "POST",
      body: JSON.stringify({ token: inviteToken, inviteToken, invitationId: rawId, workspaceId }),
    });
    return id;
  },
);

export const markNotificationRead = createAsyncThunk("notifications/readOne", async (id) => {
  await apiRequest(`/api/core/notifications/${id}/read`, { method: "PATCH" });
  return id;
});

export const markAllNotificationsRead = createAsyncThunk("notifications/readAll", async () => {
  await apiRequest("/api/core/notifications/read-all", { method: "PATCH" });
  return true;
});

const notificationSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    markLocalRead: (state, action) => {
      state.items = state.items.map((item) =>
        item.id === action.payload ? { ...item, read: true } : item,
      );
    },
    markLocalAllRead: (state) => {
      state.items = state.items.map((item) => ({ ...item, read: true }));
    },
    clearNotifications: (state) => {
      state.items = [];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        if (action.meta.staleAuth) return;
        state.items = action.payload;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
        state.items = [];
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        state.items = state.items.map((item) =>
          item.id === action.payload ? { ...item, read: true } : item,
        );
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        state.items = state.items.map((item) => ({ ...item, read: true }));
      })
      .addCase(acceptProjectInvitationFromNotification.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      .addCase(declineProjectInvitationFromNotification.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      .addCase(acceptWorkspaceInvitationFromNotification.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload.id);
      })
      .addCase(declineWorkspaceInvitationFromNotification.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      });
  },
});

export const { markLocalRead, markLocalAllRead, clearNotifications } = notificationSlice.actions;
export const selectNotifications = (state) => state.notifications.items;
export const selectUnreadCount = (state) => state.notifications.items.filter((item) => !item.read).length;
export default notificationSlice.reducer;
