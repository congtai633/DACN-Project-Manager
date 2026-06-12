import React from "react";
import { ScrollView, StyleSheet, View, TouchableOpacity, Alert } from "react-native";
import { Button, Dialog, Portal, Searchbar, Text, TextInput } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";
import { useFocusEffect } from "@react-navigation/native";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import {
  fetchWorkspaces,
  updateWorkspaceThunk,
  deleteWorkspaceThunk,
  selectWorkspaces,
  selectSelectedWorkspaceId,
  setSelectedWorkspace,
  selectProjects,
  selectTasks,
} from "../redux-thunk";
import { apiRequest } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";
const ORANGE = "#F97316";

function canManageWorkspace(workspace = {}) {
  const role = String(workspace.role || workspace.memberRole || workspace.myRole || "").toLowerCase();
  return workspace.isOwner === true || ["admin", "owner", "workspace_admin", "administrator"].includes(role);
}

function getWorkspaceMemberCount(workspace = {}) {
  if (typeof workspace.memberCount === "number") return workspace.memberCount;
  if (Array.isArray(workspace.members)) return workspace.members.length;
  if (Array.isArray(workspace.memberDetails)) return workspace.memberDetails.length;
  return 1;
}

function WorkspaceCard({ workspace, active, projects, tasks, workspaceStats, theme, isDarkMode, onSelect, onOpen, onEdit, onDelete, onMembers }) {
  const workspaceProjects = projects.filter((project) => String(project.workspaceId || project.workspace?.id || project.workspace?._id || "") === String(workspace.id));
  const projectIds = workspaceProjects.map((project) => String(project.id));
  const workspaceTasks = tasks.filter((task) => projectIds.includes(String(task.projectId)) || String(task.workspaceId || "") === String(workspace.id));
  const stats = workspaceStats?.[String(workspace.id)] || {};
  const projectCount = typeof stats.projectCount === "number"
    ? stats.projectCount
    : typeof workspace.projectCount === "number"
      ? workspace.projectCount
      : workspaceProjects.length;
  const taskCount = typeof stats.taskCount === "number"
    ? stats.taskCount
    : typeof workspace.taskCount === "number"
      ? workspace.taskCount
      : workspaceTasks.length;

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onSelect}>
      <LinearGradient
        colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC", "#ECFEFF"]}
        style={[styles.card, { borderColor: active ? TEAL : theme.cardBorder, shadowColor: theme.shadow }]}
      >
        <View style={styles.cardTop}>
          <View style={[styles.iconCircle, { backgroundColor: active ? "rgba(14,165,168,0.16)" : "rgba(37,99,235,0.12)" }]}>
            <MaterialCommunityIcons name="office-building" size={34} color={active ? TEAL : BLUE} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{workspace.name}</Text>
            <Text style={[styles.cardSub, { color: theme.subText }]} numberOfLines={2}>{workspace.description || "Workspace for projects and tasks"}</Text>
          </View>
          {active ? <MaterialCommunityIcons name="check-circle" size={28} color={TEAL} /> : null}
        </View>

        <View style={styles.statRow}>
          <View style={styles.statChip}><MaterialCommunityIcons name="shield-account" size={17} color={TEAL} /><Text style={styles.statText}>{workspace.role || "member"}</Text></View>
          <View style={styles.statChip}><MaterialCommunityIcons name="account-group" size={17} color={BLUE} /><Text style={styles.statText}>{getWorkspaceMemberCount(workspace)} members</Text></View>
        </View>

        <View style={styles.miniGrid}>
          <View style={styles.miniBox}><Text style={[styles.miniValue, { color: BLUE }]}>{projectCount}</Text><Text style={[styles.miniLabel, { color: theme.subText }]}>Projects</Text></View>
          <View style={styles.miniBox}><Text style={[styles.miniValue, { color: ORANGE }]}>{taskCount}</Text><Text style={[styles.miniLabel, { color: theme.subText }]}>Tasks</Text></View>
        </View>

        <View style={styles.actionRow}>
          <Button mode="outlined" icon="arrow-right" textColor={TEAL} style={styles.actionButton} onPress={onOpen}>
            Open
          </Button>
          <Button mode="outlined" icon="account-group" textColor={BLUE} style={styles.actionButton} onPress={onMembers}>
            Members
          </Button>
        </View>

        {canManageWorkspace(workspace) ? (
          <View style={styles.actionRow}>
            <Button mode="contained-tonal" icon="pencil" textColor={BLUE} style={styles.actionButton} onPress={onEdit}>
              Edit
            </Button>
            <Button mode="contained-tonal" icon="delete" textColor="#DC2626" style={styles.actionButton} onPress={onDelete}>
              Delete
            </Button>
          </View>
        ) : null}
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function WorkspacesScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const workspaces = useSelector(selectWorkspaces);
  const selectedWorkspaceId = useSelector(selectSelectedWorkspaceId);
  const projects = useSelector(selectProjects);
  const tasks = useSelector(selectTasks);
  const [search, setSearch] = React.useState("");
  const [editingWorkspace, setEditingWorkspace] = React.useState(null);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [workspaceStats, setWorkspaceStats] = React.useState({});

  React.useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  const loadWorkspaceStats = React.useCallback(async (workspaceList = []) => {
    const validWorkspaces = workspaceList.filter((workspace) => workspace?.id);
    if (!validWorkspaces.length) {
      setWorkspaceStats({});
      return;
    }

    const entries = await Promise.all(validWorkspaces.map(async (workspace) => {
      const workspaceId = String(workspace.id);
      try {
        const headers = { "x-workspace-id": workspaceId };
        const projectData = await apiRequest("/api/core/projects", { headers });
        const projectList = Array.isArray(projectData) ? projectData : projectData?.projects || projectData?.items || [];
        const taskData = await apiRequest("/api/core/tasks", { headers });
        const taskList = Array.isArray(taskData) ? taskData : taskData?.tasks || taskData?.items || [];
        return [workspaceId, { projectCount: projectList.length, taskCount: taskList.length }];
      } catch (error) {
        const workspaceProjects = projects.filter((project) => String(project.workspaceId || project.workspace?.id || project.workspace?._id || "") === workspaceId);
        const projectIds = workspaceProjects.map((project) => String(project.id));
        const workspaceTasks = tasks.filter((task) => projectIds.includes(String(task.projectId)) || String(task.workspaceId || "") === workspaceId);
        return [workspaceId, { projectCount: workspaceProjects.length, taskCount: workspaceTasks.length }];
      }
    }));

    setWorkspaceStats(Object.fromEntries(entries));
  }, [projects, tasks]);

  React.useEffect(() => {
    loadWorkspaceStats(workspaces);
  }, [workspaces, loadWorkspaceStats]);

  useFocusEffect(React.useCallback(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]));

  const filtered = workspaces.filter((workspace) =>
    `${workspace.name} ${workspace.description}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const handleOpen = (workspace) => {
    dispatch(setSelectedWorkspace(workspace.id));
    navigation.navigate("MainWorkspace", { workspaceId: workspace.id });
  };

  const handleOpenMembers = (workspace) => {
    dispatch(setSelectedWorkspace(workspace.id));
    navigation.navigate("WorkspaceMembers", { workspaceId: workspace.id, workspaceName: workspace.name, workspaceRole: workspace.role });
  };

  const openEditDialog = (workspace) => {
    setEditingWorkspace(workspace);
    setEditName(workspace.name || "");
    setEditDescription(workspace.description || "");
  };

  const closeEditDialog = () => {
    setEditingWorkspace(null);
    setEditName("");
    setEditDescription("");
  };

  const handleSaveEdit = async () => {
    const name = editName.trim();
    if (!name) {
      Alert.alert("Thiếu tên workspace", "Vui lòng nhập tên workspace.");
      return;
    }
    try {
      setSaving(true);
      await dispatch(updateWorkspaceThunk({
        workspaceId: editingWorkspace.id,
        name,
        description: editDescription.trim(),
      })).unwrap();
      closeEditDialog();
      Alert.alert("Thành công", "Đã cập nhật workspace.");
    } catch (error) {
      Alert.alert("Không cập nhật được", error.message || "Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWorkspace = (workspace) => {
    Alert.alert(
      "Xóa workspace?",
      `Bạn có chắc muốn xóa workspace "${workspace.name}" không?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              await dispatch(deleteWorkspaceThunk(workspace.id)).unwrap();
              Alert.alert("Đã xóa", "Workspace đã được xóa.");
            } catch (error) {
              Alert.alert("Chưa xóa được", error.message || "Backend hiện có thể chưa hỗ trợ endpoint DELETE workspace.");
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={isDarkMode ? theme.headerCard : ["#ECFEFF", "#EFF6FF", "#F8FAFC"]} style={[styles.headerCard, { borderColor: theme.cardBorder }]}>
        <MaterialCommunityIcons name="view-grid-plus" size={52} color={TEAL} />
        <Text style={[styles.title, { color: theme.text }]}>Workspaces</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Một tài khoản có thể có nhiều workspace. Project và task sẽ nằm trong workspace đang chọn.</Text>
      </LinearGradient>

      <Searchbar placeholder="Tìm workspace..." value={search} onChangeText={setSearch} style={[styles.search, { backgroundColor: theme.surface }]} inputStyle={{ color: theme.text }} placeholderTextColor={theme.subText} iconColor={TEAL} />

      <Button mode="contained" icon="plus" buttonColor={BLUE} textColor="#FFFFFF" style={styles.createButton} contentStyle={styles.buttonContent} onPress={() => navigation.navigate("CreateWorkspace")}>
        Create Workspace
      </Button>

      {filtered.length === 0 ? (
        <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.emptyCard, { borderColor: theme.cardBorder }]}>
          <MaterialCommunityIcons name="office-building-plus" size={46} color={ORANGE} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No workspace</Text>
          <Text style={[styles.emptyText, { color: theme.subText }]}>Hãy tạo workspace đầu tiên để quản lý project và task.</Text>
        </LinearGradient>
      ) : filtered.map((workspace) => (
        <WorkspaceCard
          key={workspace.id}
          workspace={workspace}
          active={String(workspace.id) === String(selectedWorkspaceId)}
          projects={projects}
          tasks={tasks}
          workspaceStats={workspaceStats}
          theme={theme}
          isDarkMode={isDarkMode}
          onSelect={() => dispatch(setSelectedWorkspace(workspace.id))}
          onOpen={() => handleOpen(workspace)}
          onMembers={() => handleOpenMembers(workspace)}
          onEdit={() => openEditDialog(workspace)}
          onDelete={() => handleDeleteWorkspace(workspace)}
        />
      ))}
      <Portal>
        <Dialog visible={Boolean(editingWorkspace)} onDismiss={closeEditDialog} style={{ backgroundColor: theme.surface }}>
          <Dialog.Title> Edit Workspace</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Workspace name"
              value={editName}
              onChangeText={setEditName}
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Description"
              value={editDescription}
              onChangeText={setEditDescription}
              mode="outlined"
              multiline
              numberOfLines={3}
              style={styles.input}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={closeEditDialog} disabled={saving}>Cancel</Button>
            <Button onPress={handleSaveEdit} loading={saving} disabled={saving}>Save</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: { padding: 18, paddingBottom: 34 },
  headerCard: { borderRadius: 30, padding: 24, alignItems: "center", borderWidth: 1, marginBottom: 16 },
  title: { fontSize: 34, fontWeight: "900", marginTop: 10 },
  subtitle: { marginTop: 6, textAlign: "center", lineHeight: 22, fontWeight: "700" },
  search: { borderRadius: 18, marginBottom: 14, elevation: 0 },
  createButton: { borderRadius: 16, marginBottom: 16 },
  buttonContent: { paddingVertical: 6 },
  card: { borderRadius: 26, padding: 18, borderWidth: 2, marginBottom: 14, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 14, elevation: 4 },
  cardTop: { flexDirection: "row", alignItems: "center" },
  iconCircle: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center" },
  cardInfo: { flex: 1, marginLeft: 14 },
  cardTitle: { fontSize: 22, fontWeight: "900" },
  cardSub: { marginTop: 4, fontWeight: "700" },
  statRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 14, gap: 8 },
  statChip: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(148,163,184,0.14)", paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  statText: { marginLeft: 5, fontWeight: "900", color: "#334155" },
  miniGrid: { flexDirection: "row", gap: 12, marginTop: 14 },
  miniBox: { flex: 1, backgroundColor: "rgba(148,163,184,0.12)", borderRadius: 18, padding: 12, alignItems: "center" },
  miniValue: { fontSize: 24, fontWeight: "900" },
  miniLabel: { fontWeight: "800" },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  actionButton: { flex: 1, borderRadius: 16, borderColor: TEAL },
  input: { marginTop: 12 },
  emptyCard: { borderRadius: 24, padding: 24, borderWidth: 1, alignItems: "center" },
  emptyTitle: { fontSize: 22, fontWeight: "900", marginTop: 10 },
  emptyText: { textAlign: "center", marginTop: 5 },
});
