import React from "react";
import { useSelector } from "react-redux";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import * as ExpoLinking from "expo-linking";

import BottomTabs from "./BottomTabs";

import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";

import ProjectDetailScreen from "../screens/ProjectDetailScreen";
import TaskDetailScreen from "../screens/TaskDetailScreen";
import CreateProjectScreen from "../screens/CreateProjectScreen";
import CreateTaskScreen from "../screens/CreateTaskScreen";
import EditProfileScreen from "../screens/EditProfileScreen";
import ChangePasswordScreen from "../screens/ChangePasswordScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import MainWorkspaceScreen from "../screens/MainWorkspaceScreen";
import WorkspaceMembersScreen from "../screens/WorkspaceMembersScreen";
import AnalyticsDashboardScreen from "../screens/AnalyticsDashboardScreen";
import ActivityLogScreen from "../screens/ActivityLogScreen";
import WorkspacesScreen from "../screens/WorkspacesScreen";
import CreateWorkspaceScreen from "../screens/CreateWorkspaceScreen";
import { selectIsAuthenticated } from "../redux-thunk";

import ForgotPasswordScreen from "../screens/ForgotPasswordScreen";
import ResetPasswordScreen from "../screens/ResetPasswordScreen";
import VerifyResetPinScreen from "../screens/VerifyResetPinScreen";

const Stack = createNativeStackNavigator();

export const linking = {
  prefixes: [
    ExpoLinking.createURL("/"),
    "projectmanagementapp://",
    "projectmanagementapp:///",
    "exp://",
    "http://localhost:3000",
  ],
  config: {
    screens: {
      VerifyResetPin: {
        path: "verify-reset-pin",
        parse: { email: (email) => String(email || "") },
      },
      ResetPassword: {
        path: "reset-password",
        parse: { token: (token) => String(token || ""), email: (email) => String(email || "") },
      },
    },
  },
};

export default function AppNavigator() {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <Stack.Navigator initialRouteName={isAuthenticated ? "MainTabs" : "Login"}>
      {!isAuthenticated ? (
        <>
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{
              headerShown: false,
            }}
          />

          <Stack.Screen
            name="Register"
            component={RegisterScreen}
            options={{
              headerShown: false,
            }}
          />

          <Stack.Screen
            name="ForgotPassword"
            component={ForgotPasswordScreen}
            options={{
              headerShown: false,
            }}
          />

          <Stack.Screen
            name="VerifyResetPin"
            component={VerifyResetPinScreen}
            options={{
              headerShown: false,
            }}
          />

        </>
      ) : (
        <>
          <Stack.Screen
            name="MainTabs"
            component={BottomTabs}
            options={{
              headerShown: false,
            }}
          />

      <Stack.Screen
        name="ProjectDetail"
        component={ProjectDetailScreen}
        options={{ title: "Project Detail" }}
      />

      <Stack.Screen
        name="TaskDetail"
        component={TaskDetailScreen}
        options={{ title: "Task Detail" }}
      />

      <Stack.Screen
        name="CreateProject"
        component={CreateProjectScreen}
        options={{ title: "Create Project" }}
      />

      <Stack.Screen
        name="CreateTask"
        component={CreateTaskScreen}
        options={{ title: "Create Task" }}
      />


      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: "Edit Profile" }}
      />

      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: "Change Password" }}
      />

      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
        options={{ title: "Notification Settings" }}
      />

      <Stack.Screen
        name="Workspaces"
        component={WorkspacesScreen}
        options={{ title: "Workspaces" }}
      />

      <Stack.Screen
        name="CreateWorkspace"
        component={CreateWorkspaceScreen}
        options={{ title: "Create Workspace" }}
      />

      <Stack.Screen
        name="MainWorkspace"
        component={MainWorkspaceScreen}
        options={{ title: "Workspace Detail" }}
      />


          <Stack.Screen
            name="AnalyticsDashboard"
            component={AnalyticsDashboardScreen}
            options={{ title: "Analytics Dashboard" }}
          />

          <Stack.Screen
            name="ActivityLog"
            component={ActivityLogScreen}
            options={{ title: "Activity Log" }}
          />
          <Stack.Screen
            name="WorkspaceMembers"
            component={WorkspaceMembersScreen}
            options={{ title: "Workspace Members" }}
          />
        </>
      )}

      <Stack.Screen
        name="ResetPassword"
        component={ResetPasswordScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
