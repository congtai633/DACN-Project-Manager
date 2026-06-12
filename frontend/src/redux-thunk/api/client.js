const DEFAULT_API_BASE_URL = "http://192.168.1.31:3000";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

const TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const USER_KEY = "currentUser";

let storeRef;

let isRefreshing = false;
let refreshSubscribers = [];

function subscribeTokenRefresh(cb) {
  refreshSubscribers.push(cb);
}

function onRefreshed(error, newAccessToken) {
  refreshSubscribers.forEach((cb) => cb(error, newAccessToken));
  refreshSubscribers = [];
}

export const injectStore = (_store) => {
  storeRef = _store;
};

export async function getAccessToken() {
  try {
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function getRefreshToken() {
  try {
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function saveAccessToken(token) {
  try {
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch (error) {
    console.log("Save token error:", error);
  }
}

export async function saveRefreshToken(token) {
  try {
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    if (token) await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
  } catch (error) {
    console.log("Save refresh token error:", error);
  }
}

export async function saveCurrentUser(user) {
  try {
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    if (user) await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.log("Save user error:", error);
  }
}

export async function getCurrentUser() {
  try {
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function removeAccessToken() {
  try {
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY]);
  } catch (error) {
    console.log("Remove auth error:", error);
  }
}

function buildErrorMessage(body, fallback) {
  if (Array.isArray(body?.errors) && body.errors.length) {
    return body.errors
      .map((err) => err.message || err.field)
      .filter(Boolean)
      .join("\n");
  }
  return body?.message || body?.error || fallback;
}

export async function apiRequest(path, options = {}) {
  const token = await getAccessToken();
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = {
    Accept: "application/json",
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  const state = storeRef?.getState();
  const workspaceId = state?.workspaces?.selectedWorkspaceId;
  if (workspaceId && !headers["x-workspace-id"]) {
    headers["x-workspace-id"] = workspaceId;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }

  if (!response.ok) {
    if (response.status === 401 && path !== "/api/iam/auth/refresh-token") {
      const refreshToken = await getRefreshToken();

      if (!refreshToken) {
        // Không có refresh token -> Đăng xuất
        await removeAccessToken();
        if (storeRef) storeRef.dispatch({ type: 'auth/logout/fulfilled' });
        throw new Error("Phiên đăng nhập đã hết hạn.");
      }

      if (isRefreshing) {
        // Đang refresh dở, đợi kết quả rồi gọi lại request cũ
        return new Promise((resolve, reject) => {
          subscribeTokenRefresh((err, newToken) => {
            if (err) return reject(err);
            options.headers = { ...options.headers, Authorization: `Bearer ${newToken}` };
            resolve(apiRequest(path, options));
          });
        });
      }

      // Chưa có ai xin refresh, mình làm
      isRefreshing = true;
      try {
        const refreshResponse = await fetch(`${API_BASE_URL}/api/iam/auth/refresh-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });

        if (!refreshResponse.ok) throw new Error("Refresh failed");
        
        const refreshResult = await refreshResponse.json();
        const tokens = refreshResult.data || refreshResult;
        
        await saveAccessToken(tokens.accessToken);
        await saveRefreshToken(tokens.refreshToken);
        
        onRefreshed(null, tokens.accessToken);
        
        // Gọi lại request ban đầu với token mới
        options.headers = { ...options.headers, Authorization: `Bearer ${tokens.accessToken}` };
        return apiRequest(path, options);
      } catch (err) {
        onRefreshed(err, null);
        await removeAccessToken();
        if (storeRef) storeRef.dispatch({ type: 'auth/logout/fulfilled' });
        throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      } finally {
        isRefreshing = false;
      }
    }

    const message = buildErrorMessage(
      body,
      `Request failed with status ${response.status}`,
    );
    throw new Error(message);
  }

  return body?.data ?? body;
}
