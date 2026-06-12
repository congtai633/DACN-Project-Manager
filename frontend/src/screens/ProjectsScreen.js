import React from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { Modal, ScrollView, StyleSheet, View, TouchableOpacity, Pressable } from "react-native";
import { Text, Searchbar, Button, Snackbar, TextInput } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { fetchProjects, fetchWorkspaces, setSelectedWorkspace, selectProjects, selectCurrentUser, selectWorkspaces, selectSelectedWorkspaceId, selectSelectedWorkspace } from "../redux-thunk";


const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";
const ORANGE = "#F97316";

function getWorkspaceId(workspace = {}) {
  return workspace.id || workspace._id || workspace.workspaceId;
}

function getWorkspaceName(workspace = {}) {
  return workspace.name || workspace.title || workspace.workspaceName || "Untitled Workspace";
}

function getProjectWorkspaceId(project = {}) {
  return project.workspaceId || project.workspace?._id || project.workspace?.id || project.workspace?.workspaceId || null;
}

function isSameUser(a, b) {
  return a && b && String(a).toLowerCase() === String(b).toLowerCase();
}

function isProjectVisibleToUser(project = {}, currentUser = {}) {
  const userId = currentUser?.id || currentUser?._id || currentUser?.userId;
  const userEmail = currentUser?.email;
  if (!userId && !userEmail) return true;

  if (isSameUser(project.createdBy, userId) || isSameUser(project.ownerId, userId) || isSameUser(project.adminId, userId)) return true;

  const members = [
    ...(Array.isArray(project.memberDetails) ? project.memberDetails : []),
    ...(Array.isArray(project.members) ? project.members : []),
  ];

  return members.some((member) => {
    if (!member) return false;
    if (typeof member !== "object") return isSameUser(member, userId);
    const memberUser = member.user || member.account || member.profile || member;
    return (
      isSameUser(memberUser.id || memberUser._id || memberUser.userId || memberUser.memberId, userId) ||
      isSameUser(memberUser.email || member.email, userEmail)
    );
  }) || (Array.isArray(project.memberIds) && project.memberIds.some((id) => isSameUser(id, userId)));
}

function WorkspaceFilter({ workspaces, selectedWorkspaceId, onSelect, theme }) {
  const [visible, setVisible] = React.useState(false);
  const selected = workspaces.find((item) => String(getWorkspaceId(item)) === String(selectedWorkspaceId));
  const selectedName = selectedWorkspaceId ? getWorkspaceName(selected || {}) : "All Workspaces";

  const handleSelect = (id) => {
    onSelect(id);
    setVisible(false);
  };

  return (
    <View style={styles.workspaceFilterWrap}>
      <Pressable onPress={() => setVisible(true)}>
        <TextInput
          label="Workspace"
          value={selectedName}
          mode="outlined"
          editable={false}
          pointerEvents="none"
          style={[styles.workspaceInput, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={BLUE}
          left={<TextInput.Icon icon="view-grid-outline" />}
          right={<TextInput.Icon icon="chevron-down" />}
        />
      </Pressable>

      <Modal
        transparent
        visible={visible}
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setVisible(false)}>
          <Pressable
            style={[
              styles.workspaceSheet,
              { backgroundColor: theme.surface, borderColor: theme.cardBorder },
            ]}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>Choose Workspace</Text>
                <Text style={[styles.sheetSubtitle, { color: theme.subText }]}>Lọc project theo workspace</Text>
              </View>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.softWhite }]}
                onPress={() => setVisible(false)}
              >
                <MaterialCommunityIcons name="close" size={22} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              <WorkspaceOption
                icon="folder-multiple-outline"
                title="All Workspaces"
                selected={!selectedWorkspaceId}
                theme={theme}
                onPress={() => handleSelect(null)}
              />
              {workspaces.map((workspace) => {
                const id = getWorkspaceId(workspace);
                const isSelected = String(id) === String(selectedWorkspaceId);
                return (
                  <WorkspaceOption
                    key={id || getWorkspaceName(workspace)}
                    icon={isSelected ? "check-circle-outline" : "view-grid-outline"}
                    title={getWorkspaceName(workspace)}
                    selected={isSelected}
                    theme={theme}
                    onPress={() => handleSelect(id)}
                  />
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function WorkspaceOption({ icon, title, selected, theme, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.workspaceOption,
        {
          backgroundColor: selected ? "rgba(37,99,235,0.12)" : theme.softWhite,
          borderColor: selected ? BLUE : theme.cardBorder,
        },
      ]}
    >
      <View style={styles.workspaceOptionLeft}>
        <MaterialCommunityIcons
          name={selected ? "check-circle" : icon}
          size={26}
          color={selected ? BLUE : theme.subText}
        />
        <Text
          numberOfLines={1}
          style={[
            styles.workspaceOptionText,
            { color: selected ? BLUE : theme.text },
          ]}
        >
          {title}
        </Text>
      </View>
      {selected && <MaterialCommunityIcons name="check" size={22} color={BLUE} />}
    </TouchableOpacity>
  );
}

function ProjectCardColor({ project, index, onPress, theme, isDarkMode }) {
  const lightColors = [
    ["#EFF6FF", "#DBEAFE"],
    ["#F0FDFA", "#CCFBF1"],
    ["#F0FDF4", "#DCFCE7"],
    ["#FFF7ED", "#FEF3C7"],
  ];

  const darkColors = [
    theme.blueCard,
    theme.tealCard,
    theme.greenCard,
    theme.orangeCard,
  ];

  const iconColors = [BLUE, TEAL, GREEN, ORANGE];

  const colors = isDarkMode
    ? darkColors[index % darkColors.length]
    : lightColors[index % lightColors.length];

  const iconColor = iconColors[index % iconColors.length];

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.projectCard,
          {
            borderColor: theme.cardBorder,
            shadowColor: theme.shadow,
          },
        ]}
      >
        <View style={[styles.topAccent, { backgroundColor: iconColor }]} />
        <View style={styles.waveOne} />
        <View style={styles.waveTwo} />

        <View style={styles.projectTop}>
          <View
            style={[styles.iconCircle, { backgroundColor: theme.softWhite }]}
          >
            <MaterialCommunityIcons
              name="briefcase-variant"
              size={34}
              color={iconColor}
            />
          </View>

          <View style={styles.projectInfo}>
            <Text style={[styles.projectTitle, { color: theme.text }]}>
              {project.name}
            </Text>

            <Text style={[styles.projectDescription, { color: theme.subText }]}>
              {project.description}
            </Text>
            {!!project.workspaceName && (
              <Text style={[styles.projectWorkspaceName, { color: theme.subText }]}>
                Workspace: {project.workspaceName}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.chipRow}>
          <View
            style={[styles.statusChip, { backgroundColor: `${iconColor}20` }]}
          >
            <MaterialCommunityIcons
              name="rocket-launch"
              size={18}
              color={iconColor}
            />
            <Text style={[styles.statusText, { color: iconColor }]}>
              {project.status}
            </Text>
          </View>

          <View
            style={[
              styles.memberBox,
              {
                backgroundColor: isDarkMode
                  ? "#111827"
                  : "rgba(255,255,255,0.7)",
              },
            ]}
          >
            <MaterialCommunityIcons
              name="account-group"
              size={18}
              color={theme.subText}
            />
            <Text style={[styles.memberText, { color: theme.subText }]}>
              {project.members}
            </Text>
          </View>
        </View>

        <Text style={[styles.progressLabel, { color: theme.text }]}>
          Progress {project.progress}%
        </Text>

        <View style={styles.progressTrack}>
          <LinearGradient
            colors={[iconColor, BLUE]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.progressFill, { width: `${project.progress}%` }]}
          />
        </View>

        <View style={styles.deadlineRow}>
          <MaterialCommunityIcons
            name="calendar-clock"
            size={18}
            color={theme.subText}
          />
          <Text style={[styles.deadlineText, { color: theme.subText }]}>
            Deadline: {project.deadline}
          </Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function ProjectsScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);

  const dispatch = useDispatch();
  const projects = useSelector(selectProjects);
  const currentUser = useSelector(selectCurrentUser);
  const workspaces = useSelector(selectWorkspaces);
  const selectedWorkspaceId = useSelector(selectSelectedWorkspaceId);
  const selectedWorkspace = useSelector(selectSelectedWorkspace);
  const currentUserIdentity = currentUser?.id || currentUser?._id || currentUser?.userId || currentUser?.email || "";

  const [search, setSearch] = React.useState("");
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    dispatch(fetchWorkspaces());
    dispatch(fetchProjects());
  }, [dispatch, currentUserIdentity]);

  useFocusEffect(
    React.useCallback(() => {
      dispatch(fetchWorkspaces());
      dispatch(fetchProjects());
    }, [dispatch, currentUserIdentity]),
  );

  React.useEffect(() => {
    if (!selectedWorkspaceId) return;
    dispatch(fetchProjects());
  }, [dispatch, selectedWorkspaceId, currentUserIdentity]);

  const visibleWorkspaceIds = new Set(workspaces.map((workspace) => String(getWorkspaceId(workspace))));
  const projectsInWorkspace = projects.filter((project) => {
    const projectWorkspaceId = getProjectWorkspaceId(project);
    const matchWorkspace = selectedWorkspaceId
      ? String(projectWorkspaceId || "") === String(selectedWorkspaceId)
      : visibleWorkspaceIds.size === 0 || visibleWorkspaceIds.has(String(projectWorkspaceId));

    return matchWorkspace && isProjectVisibleToUser(project, currentUser);
  });

  const filteredProjects = projectsInWorkspace.filter((project) =>
    project.name.toLowerCase().includes(search.toLowerCase()),
  );

  const isAdminWorkspace = (w = {}) => {
    let role = w.role || w.memberRole || w.myRole || w.userRole || "";
    if (typeof role === "object") role = role.name || role.role || role.value || "";
    role = String(role).toLowerCase();
    return w.isAdmin || w.isOwner || ["admin", "owner", "manager", "workspace_admin", "workspace_manager", "administrator"].includes(role);
  };

  const handleCreateProject = () => {
    const selectedIsAdmin = selectedWorkspaceId
      ? workspaces.some((w) => String(getWorkspaceId(w)) === String(selectedWorkspaceId) && isAdminWorkspace(w))
      : false;

    let targetWorkspaceId = selectedIsAdmin ? selectedWorkspaceId : null;

    if (!targetWorkspaceId) {
      const firstAdminWorkspace = workspaces.find(isAdminWorkspace);
      targetWorkspaceId = firstAdminWorkspace ? getWorkspaceId(firstAdminWorkspace) : null;
    }

    if (!targetWorkspaceId) {
      setVisible(true);
      return;
    }

    dispatch(setSelectedWorkspace(targetWorkspaceId));
    navigation.navigate("CreateProject", { workspaceId: targetWorkspaceId });
  };

  return (
    <>
      <ScrollView
        style={[styles.container, { backgroundColor: theme.background }]}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={
            isDarkMode ? theme.headerCard : ["#EFF6FF", "#ECFEFF", "#F8FAFC"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.headerCard,
            {
              borderColor: theme.cardBorder,
              shadowColor: theme.shadow,
            },
          ]}
        >
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Projects</Text>

            <Text style={[styles.subtitle, { color: theme.subText }]}>
              Chọn workspace để xem project bạn tham gia hoặc workspace bạn quản lý
            </Text>

            <View style={styles.rolePill}>
              <MaterialCommunityIcons
                name="shield-account"
                size={18}
                color={BLUE}
              />
              <Text style={styles.roleText}>Workspace: {selectedWorkspace?.name || "All"}</Text>
            </View>
          </View>

          <View
            style={[styles.headerIcon, { backgroundColor: theme.softWhite }]}
          >
            <MaterialCommunityIcons
              name="folder-multiple"
              size={42}
              color={BLUE}
            />
          </View>
        </LinearGradient>


        <WorkspaceFilter
          workspaces={workspaces}
          selectedWorkspaceId={selectedWorkspaceId}
          onSelect={(id) => dispatch(setSelectedWorkspace(id))}
          theme={theme}
        />

        <Searchbar
          placeholder="Tìm project..."
          value={search}
          onChangeText={setSearch}
          style={[styles.search, { backgroundColor: theme.surface }]}
          inputStyle={{ color: theme.text }}
          placeholderTextColor={theme.subText}
          iconColor={BLUE}
        />

        <Button
          mode="contained"
          icon="plus"
          buttonColor={BLUE}
          textColor="#FFFFFF"
          onPress={handleCreateProject}
          style={styles.createButton}
          contentStyle={styles.buttonContent}
        >
          Create Project
        </Button>

        {filteredProjects.map((project, index) => (
          <ProjectCardColor
            key={project.id}
            project={project}
            index={index}
            theme={theme}
            isDarkMode={isDarkMode}
            onPress={() =>
              navigation.navigate("ProjectDetail", { projectId: project.id, workspaceId: getProjectWorkspaceId(project), workspaceName: project.workspaceName })
            }
          />
        ))}
      </ScrollView>

      <Snackbar visible={visible} onDismiss={() => setVisible(false)}>
        Bạn không có quyền tạo project.
      </Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 18,
    paddingBottom: 34,
  },
  headerCard: {
    borderRadius: 28,
    padding: 22,
    marginBottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  title: {
    fontSize: 34,
    fontWeight: "900",
  },
  subtitle: {
    fontSize: 16,
    marginTop: 6,
  },
  rolePill: {
    marginTop: 14,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(37,99,235,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  roleText: {
    marginLeft: 6,
    color: BLUE,
    fontWeight: "800",
  },
  headerIcon: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: "center",
    justifyContent: "center",
  },
  workspaceFilterWrap: {
    marginBottom: 14,
  },
  workspaceInput: {
    borderRadius: 18,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15,23,42,0.45)",
  },
  workspaceSheet: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    maxHeight: "70%",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 10,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: "900",
  },
  sheetSubtitle: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 3,
  },
  closeButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetList: {
    maxHeight: 360,
  },
  workspaceOption: {
    minHeight: 64,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  workspaceOptionLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 12,
  },
  workspaceOptionText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 17,
    fontWeight: "900",
  },
  search: {
    borderRadius: 18,
    marginBottom: 14,
  },
  createButton: {
    borderRadius: 16,
    marginBottom: 18,
  },
  buttonContent: {
    paddingVertical: 6,
  },
  projectCard: {
    borderRadius: 26,
    padding: 20,
    marginBottom: 16,
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  topAccent: {
    position: "absolute",
    top: 16,
    left: 20,
    width: 46,
    height: 5,
    borderRadius: 999,
  },
  waveOne: {
    position: "absolute",
    right: -42,
    bottom: -36,
    width: 150,
    height: 100,
    borderRadius: 90,
    backgroundColor: "rgba(14,165,168,0.10)",
    transform: [{ rotate: "-20deg" }],
  },
  waveTwo: {
    position: "absolute",
    right: 30,
    bottom: -52,
    width: 130,
    height: 90,
    borderRadius: 70,
    backgroundColor: "rgba(37,99,235,0.08)",
    transform: [{ rotate: "-14deg" }],
  },
  projectTop: {
    flexDirection: "row",
    marginTop: 14,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  projectInfo: {
    flex: 1,
    marginLeft: 14,
  },
  projectTitle: {
    fontSize: 22,
    fontWeight: "900",
  },
  projectDescription: {
    marginTop: 6,
    lineHeight: 21,
  },
  chipRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  statusText: {
    marginLeft: 6,
    fontWeight: "900",
  },
  memberBox: {
    marginLeft: 10,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  memberText: {
    marginLeft: 5,
    fontWeight: "800",
  },
  progressLabel: {
    marginTop: 16,
    fontWeight: "900",
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: "rgba(148,163,184,0.24)",
    marginTop: 9,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  deadlineRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  deadlineText: {
    marginLeft: 6,
    fontWeight: "700",
  },
});
