import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../api/client";
import { getAuthIdentity, isStaleAuthRequest } from "../utils";
import { acceptWorkspaceInvitationFromNotification } from "./notificationSlice";

function valueOfId(value) {
  if (!value) return "";
  if (typeof value === "object") return String(value.id || value._id || value.userId || value.email || "").toLowerCase();
  return String(value).toLowerCase();
}

function isSameUserId(a, b) {
  const left = valueOfId(a);
  const right = valueOfId(b);
  return Boolean(left && right && left === right);
}

function getWorkspaceOwnerId(workspace = {}) {
  return workspace.createdBy || workspace.createdById || workspace.creatorId || workspace.ownerId || workspace.adminId || workspace.userId || workspace.owner?.id || workspace.owner?._id || workspace.admin?.id || workspace.admin?._id;
}

function getMemberList(data) {
  if (Array.isArray(data)) return data;
  return data?.members || data?.items || data?.users || data?.data || [];
}

function getMyWorkspaceRole(workspace = {}, currentUser = {}) {
  const rawRole = workspace.role || workspace.memberRole || workspace.myRole || workspace.userRole || workspace.permission || workspace.membership?.role;
  if (rawRole) return String(rawRole).toLowerCase();

  const currentUserId = currentUser.id || currentUser._id || currentUser.userId;
  const currentUserEmail = currentUser.email;
  if (
    workspace.isOwner === true ||
    workspace.isAdmin === true ||
    isSameUserId(getWorkspaceOwnerId(workspace), currentUserId) ||
    isSameUserId(workspace.createdByEmail || workspace.ownerEmail || workspace.adminEmail, currentUserEmail)
  ) {
    return "admin";
  }

  const members = Array.isArray(workspace.members) ? workspace.members : [];
  const me = members.find((member) => {
    const memberUser = member.user || member.account || member.profile || member;
    return isSameUserId(memberUser.id || memberUser._id || memberUser.userId || member.userId, currentUserId) || isSameUserId(memberUser.email, currentUserEmail);
  });
  if (me?.role) return String(me.role).toLowerCase();

  return "member";
}

export function normalizeWorkspace(workspace = {}, currentUser = {}) {
  const id = workspace.id || workspace._id || workspace.workspaceId;
  const role = getMyWorkspaceRole(workspace, currentUser);
  return {
    ...workspace,
    id,
    workspaceId: id,
    name: workspace.name || workspace.title || workspace.workspaceName || "Untitled Workspace",
    description: workspace.description || "",
    role,
    memberRole: role,
    myRole: role,
    isAdmin: role === "admin" || role === "manager" || role === "owner",
    members: Array.isArray(workspace.members)
      ? workspace.members
      : Array.isArray(workspace.memberDetails)
        ? workspace.memberDetails
        : [],
    memberCount: workspace.memberCount ?? workspace.members?.length ?? workspace.memberDetails?.length ?? 1,
  };
}

const initialState = {
  items: [],
  selectedWorkspaceId: null,
  loading: false,
  error: null,
};

export const fetchWorkspaces = createAsyncThunk("workspaces/fetch", async (_, { getState }) => {
  const currentUser = getState().auth.user || {};
  const startedIdentity = getAuthIdentity(getState());
  try {
    const data = await apiRequest("/api/iam/workspaces");
    const list = Array.isArray(data) ? data : data?.workspaces || data?.items || data?.data || [];
    if (Array.isArray(list)) {
      const items = await Promise.all(list.map(async (item) => {
        const workspace = normalizeWorkspace(item, currentUser);
        if (!workspace.id) return workspace;

        try {
          const memberData = await apiRequest(`/api/iam/workspaces/${encodeURIComponent(workspace.id)}/members`);
          const members = getMemberList(memberData);
          return normalizeWorkspace({ ...workspace, members, memberCount: members.length }, currentUser);
        } catch {
          return workspace;
        }
      }));
      return {
        items,
        staleAuth: isStaleAuthRequest(getState, startedIdentity),
      };
    }
    return { items: [], staleAuth: isStaleAuthRequest(getState, startedIdentity) };
  } catch (error) {
    const userWorkspace = currentUser.workspace || (currentUser.workspaceId ? {
      id: currentUser.workspaceId,
      name: currentUser.workspaceName || "Main Workspace",
      role: currentUser.role || "admin",
    } : null);
    return {
      items: userWorkspace ? [normalizeWorkspace(userWorkspace, currentUser)] : [],
      staleAuth: isStaleAuthRequest(getState, startedIdentity),
    };
  }
});

export const createWorkspaceThunk = createAsyncThunk("workspaces/create", async (payload, { getState }) => {
  const currentUser = getState().auth.user || {};
  try {
    const data = await apiRequest("/api/iam/workspaces", { method: "POST", body: JSON.stringify(payload) });
    return normalizeWorkspace(data?.workspace || data?.data || data, currentUser);
  } catch (error) {
    throw error || new Error("Không tạo được workspace");
  }
});

export const updateWorkspaceThunk = createAsyncThunk("workspaces/update", async ({ workspaceId, name, description, logoUrl }, { getState }) => {
  const currentUser = getState().auth.user || {};
  const payload = { name, description };
  if (logoUrl !== undefined) payload.logoUrl = logoUrl || null;
  try {
    const data = await apiRequest(`/api/iam/workspaces/${workspaceId}`, { method: "PUT", body: JSON.stringify(payload) });
    return normalizeWorkspace(data?.workspace || data?.data || data, currentUser);
  } catch (error) {
    throw error || new Error("Không cập nhật được workspace");
  }
});

export const deleteWorkspaceThunk = createAsyncThunk("workspaces/delete", async (workspaceId) => {
  try {
    await apiRequest(`/api/iam/workspaces/${workspaceId}`, { method: "DELETE" });
    return workspaceId;
  } catch (error) {
    throw error || new Error("Backend hiện chưa hỗ trợ xóa workspace");
  }
});

export const inviteWorkspaceMemberThunk = createAsyncThunk(
  "workspaces/inviteMember",
  async ({ workspaceId, keyword, role = "member" }) => {
    const text = String(keyword || "").trim();
    const payload = {
      role,
      ...(text.includes("@") ? { email: text } : { keyword: text }),
    };
    try {
      return await apiRequest(`/api/iam/workspaces/${workspaceId}/members/invite`, { method: "POST", body: JSON.stringify(payload) });
    } catch (error) {
      throw error || new Error("Không mời được member vào workspace");
    }
  },
);

export const removeWorkspaceMemberThunk = createAsyncThunk(
  "workspaces/removeMember",
  async ({ workspaceId, memberId }) => {
    try {
      await apiRequest(`/api/iam/workspaces/${workspaceId}/members/${memberId}`, { method: "DELETE" });
      return { workspaceId, memberId };
    } catch (error) {
      throw error || new Error("Không remove được member khỏi workspace");
    }
  },
);

export const changeWorkspaceMemberRoleThunk = createAsyncThunk(
  "workspaces/changeMemberRole",
  async ({ workspaceId, memberId, role }) => {
    const payload = { role };
    try {
      const data = await apiRequest(`/api/iam/workspaces/${workspaceId}/members/${memberId}/role`, { method: "PATCH", body: JSON.stringify(payload) });
      return { workspaceId, memberId, role, data };
    } catch (error) {
      throw error || new Error("Backend hiện chưa hỗ trợ đổi role member trong workspace");
    }
  },
);

const workspaceSlice = createSlice({
  name: "workspaces",
  initialState,
  reducers: {
    setSelectedWorkspace: (state, action) => {
      state.selectedWorkspaceId = action.payload;
    },
    clearWorkspaces: (state) => {
      state.items = [];
      state.selectedWorkspaceId = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.staleAuth) return;
        const fetchedIds = new Set(action.payload.items.map((item) => String(item.id)));
        const locallyAccepted = state.items.filter((item) => item.localAccepted && item.id && !fetchedIds.has(String(item.id)));
        state.items = [...action.payload.items, ...locallyAccepted];
        const hasSelectedWorkspace = state.items.some((item) => String(item.id) === String(state.selectedWorkspaceId));
        if (!hasSelectedWorkspace) {
          state.selectedWorkspaceId = state.items[0]?.id || null;
        }
      })
      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(createWorkspaceThunk.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
        state.selectedWorkspaceId = action.payload.id;
      })
      .addCase(updateWorkspaceThunk.fulfilled, (state, action) => {
        const index = state.items.findIndex((item) => String(item.id) === String(action.payload.id));
        if (index >= 0) state.items[index] = { ...state.items[index], ...action.payload };
      })
      .addCase(deleteWorkspaceThunk.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => String(item.id) !== String(action.payload));
        if (String(state.selectedWorkspaceId) === String(action.payload)) {
          state.selectedWorkspaceId = state.items[0]?.id || null;
        }
      })
      .addCase(acceptWorkspaceInvitationFromNotification.fulfilled, (state, action) => {
        const workspace = normalizeWorkspace(action.payload.workspace || { id: action.payload.workspaceId });
        if (!workspace.id) return;

        const index = state.items.findIndex((item) => String(item.id) === String(workspace.id));
        if (index >= 0) {
          state.items[index] = { ...state.items[index], ...workspace, localAccepted: true };
        } else {
          state.items.unshift({ ...workspace, localAccepted: true });
        }
        state.selectedWorkspaceId = workspace.id;
      });
  },
});

export const { setSelectedWorkspace, clearWorkspaces } = workspaceSlice.actions;
export const selectWorkspaces = (state) => state.workspaces.items;
export const selectSelectedWorkspaceId = (state) => state.workspaces.selectedWorkspaceId;
export const selectSelectedWorkspace = (state) => state.workspaces.items.find((item) => String(item.id) === String(state.workspaces.selectedWorkspaceId)) || null;
export const selectWorkspacesLoading = (state) => state.workspaces.loading;
export default workspaceSlice.reducer;
