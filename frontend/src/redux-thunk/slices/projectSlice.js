import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../api/client";
import { getAuthIdentity, isStaleAuthRequest, normalizeProject } from "../utils";


function sameId(a, b) {
  return a && b && String(a) === String(b);
}



const initialState = {
  items: [],
  selectedProject: null,
  loading: false,
  error: null,
};

function buildProjectBody(payload = {}) {
  const body = {};
  ["name", "description", "visibility", "dueDate", "status", "workspaceId", "ownerName", "ownerFullName", "ownerEmail"].forEach((field) => {
    if (payload[field] !== undefined) body[field] = payload[field];
  });
  return body;
}

function workspaceHeaders(workspaceId) {
  return workspaceId ? { "x-workspace-id": workspaceId } : undefined;
}

function normalizeProjectMemberRole(role) {
  return role === "manager" ? "manager" : "member";
}

export const fetchProjects = createAsyncThunk("projects/fetchProjects", async (_, { getState, fulfillWithValue }) => {
  const startedIdentity = getAuthIdentity(getState());
  const data = await apiRequest("/api/core/projects");
  const list = Array.isArray(data) ? data : data?.projects || data?.items || [];
  return fulfillWithValue(list.map(normalizeProject), {
    staleAuth: isStaleAuthRequest(getState, startedIdentity),
  });
});

export const createProjectThunk = createAsyncThunk(
  "projects/createProject",
  async (payload) => {
    const data = await apiRequest("/api/core/projects", {
      method: "POST",
      headers: payload.workspaceId ? { "x-workspace-id": payload.workspaceId } : undefined,
      body: JSON.stringify(buildProjectBody(payload)),
    });
    return normalizeProject(data?.project || data);
  },
);


export const inviteProjectByEmailThunk = createAsyncThunk(
  "projects/inviteByEmail",
  async ({ projectId, workspaceId, email }) => {
    return apiRequest(`/api/core/projects/${projectId}/invitations/email`, {
      method: "POST",
      headers: workspaceHeaders(workspaceId),
      body: JSON.stringify({ email }),
    });
  },
);

export const inviteExistingMemberThunk = createAsyncThunk(
  "projects/inviteExistingMember",
  async ({ projectId, workspaceId, userId, memberId, fullName, name, email }) => {
    const targetUserId = userId || memberId;
    const payload = {
      ...(targetUserId ? { userId: String(targetUserId) } : {}),
      ...(fullName || name ? { fullName: fullName || name } : {}),
      ...(email ? { email } : {}),
    };

    try {
      const data = await apiRequest(`/api/core/projects/${projectId}/invitations/existing`, {
        method: "POST",
        headers: workspaceHeaders(workspaceId),
        body: JSON.stringify(payload),
      });
      return normalizeProject(data?.project || data?.workspace || data);
    } catch (error) {
      throw error || new Error("Không thêm được workspace member vào project");
    }
  },
);

export const acceptProjectInviteThunk = createAsyncThunk(
  "projects/acceptInvite",
  async (token) => {
    const data = await apiRequest("/api/core/projects/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    return normalizeProject(data?.project || data);
  },
);

export const updateProjectThunk = createAsyncThunk(
  "projects/updateProject",
  async ({ id, workspaceId, ...payload }) => {
    const data = await apiRequest(`/api/core/projects/${id}`, {
      method: "PUT",
      headers: workspaceHeaders(workspaceId),
      body: JSON.stringify(buildProjectBody(payload)),
    });
    return normalizeProject(data?.project || data);
  },
);

export const deleteProjectThunk = createAsyncThunk(
  "projects/deleteProject",
  async (input) => {
    const id = typeof input === "object" ? input.id || input.projectId : input;
    const workspaceId = typeof input === "object" ? input.workspaceId : undefined;
    await apiRequest(`/api/core/projects/${id}`, {
      method: "DELETE",
      headers: workspaceHeaders(workspaceId),
    });
    return id;
  },
);

export const removeProjectMemberThunk = createAsyncThunk(
  "projects/removeMember",
  async ({ projectId, workspaceId, memberId, email }) => {
    try {
      await apiRequest(`/api/core/projects/${projectId}/members/${memberId}`, {
        method: "DELETE",
        headers: workspaceHeaders(workspaceId),
      });
      return { projectId, memberId, email };
    } catch (error) {
      throw error || new Error("Backend hiện chưa hỗ trợ remove member khỏi project");
    }
  },
);

export const changeProjectMemberRoleThunk = createAsyncThunk(
  "projects/changeMemberRole",
  async ({ projectId, workspaceId, memberId, email, role }) => {
    const payload = { role: normalizeProjectMemberRole(role) };
    try {
      const target = encodeURIComponent(String(memberId || email || ""));
      const data = await apiRequest(`/api/core/projects/${projectId}/members/${target}/role`, {
        method: "PATCH",
        headers: workspaceHeaders(workspaceId),
        body: JSON.stringify(payload),
      });
      const updatedProject = normalizeProject(data?.project || data);
      return { projectId, memberId, email, role: payload.role, project: updatedProject };
    } catch (error) {
      throw error || new Error("Backend hiện chưa hỗ trợ đổi role member trong project");
    }
  },
);

export const fetchProjectById = createAsyncThunk("projects/fetchProjectById", async (id) => {
  const data = await apiRequest(`/api/core/projects/${id}`);
  return normalizeProject(data?.project || data);
});

const projectSlice = createSlice({
  name: "projects",
  initialState,
  reducers: {
    addLocalProject: (state, action) => {
      state.items.unshift(normalizeProject(action.payload));
    },
    clearProjects: (state) => {
      state.items = [];
      state.selectedProject = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.loading = false;
        if (action.meta.staleAuth) return;
        state.items = action.payload;
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
        state.items = [];
      })
      .addCase(fetchProjectById.fulfilled, (state, action) => {
        state.selectedProject = action.payload;
      })
      .addCase(inviteExistingMemberThunk.fulfilled, (state, action) => {
        state.items = state.items.map((project) =>
          project.id === action.payload.id ? action.payload : project,
        );
        if (state.selectedProject?.id === action.payload.id) state.selectedProject = action.payload;
      })
      .addCase(acceptProjectInviteThunk.fulfilled, (state, action) => {
        state.items = state.items.map((project) =>
          project.id === action.payload.id ? action.payload : project,
        );
      })

      .addCase(removeProjectMemberThunk.fulfilled, (state, action) => {
        const { projectId, memberId, email } = action.payload;
        const updateMembers = (project) => {
          if (!project || !sameId(project.id, projectId)) return project;
          const filterMember = (member) => {
            const currentId = member?.id || member?._id || member?.userId || member?.memberId || member;
            const currentEmail = member?.email || member?.user?.email || "";
            return !(sameId(currentId, memberId) || (email && currentEmail && String(currentEmail).toLowerCase() === String(email).toLowerCase()));
          };
          return {
            ...project,
            memberDetails: Array.isArray(project.memberDetails) ? project.memberDetails.filter(filterMember) : project.memberDetails,
            members: Array.isArray(project.members) ? project.members.filter(filterMember) : Math.max(Number(project.members || 1) - 1, 0),
            memberIds: Array.isArray(project.memberIds) ? project.memberIds.filter((id) => !sameId(id, memberId)) : project.memberIds,
          };
        };
        state.items = state.items.map(updateMembers);
        if (state.selectedProject) state.selectedProject = updateMembers(state.selectedProject);
      })
      .addCase(changeProjectMemberRoleThunk.fulfilled, (state, action) => {
        const { projectId, memberId, email, role, project: updatedProject } = action.payload;
        if (updatedProject?.id) {
          state.items = state.items.map((project) => project.id === updatedProject.id ? updatedProject : project);
          if (state.selectedProject?.id === updatedProject.id) state.selectedProject = updatedProject;
          return;
        }
        const updateRole = (project) => {
          if (!project || !sameId(project.id, projectId)) return project;
          const patch = (member) => {
            if (!member || typeof member !== "object") return member;
            const currentId = member.id || member._id || member.userId || member.memberId;
            const currentEmail = member.email || member.user?.email || "";
            if (sameId(currentId, memberId) || (email && currentEmail && String(currentEmail).toLowerCase() === String(email).toLowerCase())) {
              return { ...member, role, projectRole: role, memberRole: role };
            }
            return member;
          };
          return {
            ...project,
            memberDetails: Array.isArray(project.memberDetails) ? project.memberDetails.map(patch) : project.memberDetails,
            members: Array.isArray(project.members) ? project.members.map(patch) : project.members,
          };
        };
        state.items = state.items.map(updateRole);
        if (state.selectedProject) state.selectedProject = updateRole(state.selectedProject);
      })
      .addCase(createProjectThunk.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(updateProjectThunk.fulfilled, (state, action) => {
        state.items = state.items.map((project) =>
          project.id === action.payload.id ? action.payload : project,
        );
        if (state.selectedProject?.id === action.payload.id) {
          state.selectedProject = action.payload;
        }
      })
      .addCase(deleteProjectThunk.fulfilled, (state, action) => {
        state.items = state.items.filter((project) => project.id !== action.payload);
        if (state.selectedProject?.id === action.payload) {
          state.selectedProject = null;
        }
      });
  },
});

export const { addLocalProject, clearProjects } = projectSlice.actions;
export const selectProjects = (state) => state.projects.items;
export const selectProjectsLoading = (state) => state.projects.loading;
export const selectProjectsError = (state) => state.projects.error;
export default projectSlice.reducer;
