import { combineReducers, configureStore } from "@reduxjs/toolkit";

import authReducer from "./slices/authSlice";
import dashboardReducer from "./slices/dashboardSlice";
import notificationReducer from "./slices/notificationSlice";
import projectReducer from "./slices/projectSlice";
import taskReducer from "./slices/taskSlice";
import workspaceReducer from "./slices/workspaceSlice";
import analyticsReducer from "./slices/analyticsSlice";
import activityReducer from "./slices/activitySlice";

const appReducer = combineReducers({
  auth: authReducer,
  dashboard: dashboardReducer,
  notifications: notificationReducer,
  projects: projectReducer,
  tasks: taskReducer,
  workspaces: workspaceReducer,
  analytics: analyticsReducer,
  activities: activityReducer,
});

function rootReducer(state, action) {
  if (
    action.type === "auth/login/fulfilled" ||
    action.type === "auth/register/fulfilled" ||
    action.type === "auth/logout/fulfilled"
  ) {
    return appReducer(undefined, action);
  }

  return appReducer(state, action);
}

export const store = configureStore({
  reducer: rootReducer,
});

export default store;
