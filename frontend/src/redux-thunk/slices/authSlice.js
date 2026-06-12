import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  apiRequest,
  getAccessToken,
  removeAccessToken,
  saveAccessToken,
  saveCurrentUser,
  saveRefreshToken,
} from "../api/client";

const initialState = {
  user: null,
  token: null,
  isAuthenticated: false,
  bootstrapped: false,
  loading: false,
  error: null,
};

function normalizeUser(user) {
  if (!user) return null;
  return {
    ...user,
    id: user.id || user._id,
    name: user.name || user.fullName || "Người dùng",
    fullName: user.fullName || user.name || "Người dùng",
    role: user.role || "member",
  };
}

async function persistAuth(data) {
  const token = data?.accessToken || data?.token;
  const refreshToken = data?.refreshToken;
  const user = normalizeUser(data?.user);
  
  await saveAccessToken(token);
  if (refreshToken) await saveRefreshToken(refreshToken);
  await saveCurrentUser(user);
  
  return { user, token };
}

export const bootstrapAuth = createAsyncThunk("auth/bootstrap", async () => {
  const token = await getAccessToken();

  if (!token) {
    await removeAccessToken();
    return { user: null, token: null };
  }

  try {
    // Luôn đồng bộ user mới nhất từ backend khi mở app lại.
    const serverUser = await apiRequest("/api/iam/users/me");
    const user = normalizeUser(serverUser?.user || serverUser);
    await saveCurrentUser(user);
    return { user, token };
  } catch (error) {
    // Nếu token hết hạn/sai, xóa session local để app quay về Login.
    await removeAccessToken();
    throw error;
  }
});

export const loginThunk = createAsyncThunk(
  "auth/login",
  async ({ email, password }) => {
    const data = await apiRequest("/api/iam/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return await persistAuth(data);
  },
);

export const registerThunk = createAsyncThunk(
  "auth/register",
  async ({ fullName, email, password }) => {
    const registerData = await apiRequest("/api/iam/auth/register", {
      method: "POST",
      body: JSON.stringify({ fullName, email, password }),
    });

    await persistAuth(registerData);

    const slugBase = email.split("@")[0].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "workspace";
    const slug = `${slugBase}-${Date.now()}`;

    await apiRequest("/api/iam/workspaces", {
      method: "POST",
      body: JSON.stringify({
        name: `${fullName.trim()} Workspace`,
        slug,
        description: "Workspace created from mobile app",
      }),
    });

    // Login again after workspace creation so JWT contains workspaceId and admin role.
    const loginData = await apiRequest("/api/iam/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    return await persistAuth(loginData);
  },
);

export const logoutThunk = createAsyncThunk("auth/logout", async () => {
  try {
    await apiRequest("/api/iam/auth/logout", { method: "POST" });
  } catch {
    // Token may be expired; still clear local session.
  }
  await removeAccessToken();
  return true;
});

export const forgotPasswordThunk = createAsyncThunk(
  "auth/forgotPassword",
  async ({ email }) => {
    const data = await apiRequest("/api/iam/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    return data;
  }
);

export const verifyResetPinThunk = createAsyncThunk(
  "auth/verifyResetPin",
  async ({ email, pin }) => {
    const data = await apiRequest("/api/iam/auth/verify-reset-pin", {
      method: "POST",
      body: JSON.stringify({ email, pin }),
    });
    return data;
  }
);

export const resetPasswordThunk = createAsyncThunk(
  "auth/resetPassword",
  async ({ token, password }) => {
    const data = await apiRequest("/api/iam/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
    return data;
  }
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setLocalUser: (state, action) => {
      state.user = normalizeUser(action.payload);
      state.isAuthenticated = Boolean(action.payload);
    },
    clearAuthError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuth.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.loading = false;
        state.bootstrapped = true;
        state.user = action.payload.user;
        state.token = action.payload.token || null;
        state.isAuthenticated = Boolean(action.payload.token && action.payload.user);
      })
      .addCase(bootstrapAuth.rejected, (state) => {
        state.loading = false;
        state.bootstrapped = true;
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
      })
      .addCase(loginThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.bootstrapped = true;
        state.user = action.payload.user;
        state.token = action.payload.token || null;
        state.isAuthenticated = Boolean(action.payload.token);
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(registerThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.bootstrapped = true;
        state.user = action.payload.user;
        state.token = action.payload.token || null;
        state.isAuthenticated = Boolean(action.payload.token);
      })
      .addCase(registerThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.bootstrapped = true;
      });
  },
});

export const { setLocalUser, clearAuthError } = authSlice.actions;
export const selectCurrentUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectAuthBootstrapped = (state) => state.auth.bootstrapped;
export const selectAuthLoading = (state) => state.auth.loading;
export const selectAuthError = (state) => state.auth.error;
export default authSlice.reducer;
