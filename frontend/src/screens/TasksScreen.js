import React from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Modal,
  ScrollView,
  StyleSheet,
  View,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import {
  Text,
  Searchbar,
  SegmentedButtons,
  Button,
  Snackbar,
} from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { fetchProjects, fetchTasks, fetchWorkspaces, selectTasks, selectCurrentUser, selectProjects, selectSelectedWorkspaceId, selectWorkspaces } from "../redux-thunk";

import AppPickerModal from "../components/AppPickerModal";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";
const ORANGE = "#F97316";


function normalizeDateSearch(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{4}))?$/);
  if (!match) return raw.toLowerCase();
  const [, day, month, year] = match;
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}${year ? `/${year}` : ""}`.toLowerCase();
}

function getAssigneeSearchText(task = {}) {
  const assignee = task.assignee;
  const assigneeObjectText = typeof assignee === "object" && assignee !== null
    ? [assignee.fullName, assignee.name, assignee.email, assignee.displayName]
        .filter(Boolean)
        .join(" ")
    : String(assignee || "");

  return [
    assigneeObjectText,
    task.assigneeName,
    task.assigneeEmail,
    task.assigneeId,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function sameId(a, b) {
  return Boolean(a && b && String(a) === String(b));
}

function sameEmail(a, b) {
  return Boolean(a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase());
}

function getMemberId(member = {}) {
  if (member.userId && typeof member.userId === "object") return member.userId._id || member.userId.id || member.userId.userId;
  return member.userId || member.id || member._id || member.memberId;
}

function getProjectRoleForUser(project = {}, currentUser = {}) {
  const userId = currentUser.id || currentUser._id || currentUser.userId;
  const email = currentUser.email;
  const members = [
    ...(Array.isArray(project.memberDetails) ? project.memberDetails : []),
    ...(Array.isArray(project.members) ? project.members : []),
  ];
  const me = members.find((member = {}) => sameId(getMemberId(member), userId) || sameEmail(member.email || member.user?.email, email));
  return String(me?.projectRole || me?.memberRole || me?.role || "").toLowerCase();
}

function isWorkspaceManagerRole(role = "") {
  return ["admin", "manager", "owner", "workspace_admin"].includes(String(role || "").toLowerCase());
}

function TaskColorCard({ task, onPress, theme, isDarkMode }) {
  const statusColor =
    task.status === "Done"
      ? GREEN
      : task.status === "In Progress"
        ? TEAL
        : ORANGE;

  const priorityColor =
    task.priority === "High"
      ? "#EF4444"
      : task.priority === "Medium"
        ? "#F59E0B"
        : GREEN;

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
      <LinearGradient
        colors={
          isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC", "#ECFEFF"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.taskCard,
          {
            borderColor: theme.cardBorder,
            shadowColor: theme.shadow,
          },
        ]}
      >
        <View style={[styles.taskAccent, { backgroundColor: statusColor }]} />

        <View style={styles.taskTop}>
          <View
            style={[
              styles.taskIconBox,
              { backgroundColor: `${statusColor}18` },
            ]}
          >
            <MaterialCommunityIcons
              name="clipboard-check-outline"
              size={32}
              color={statusColor}
            />
          </View>

          <View style={styles.taskContent}>
            <Text style={[styles.taskTitle, { color: theme.text }]}>
              {task.title}
            </Text>

            <View style={styles.projectRow}>
              <MaterialCommunityIcons
                name="folder-outline"
                size={17}
                color={theme.subText}
              />
              <Text style={[styles.taskProject, { color: theme.subText }]}>
                {task.project}
              </Text>
            </View>
          </View>

          <MaterialCommunityIcons
            name="chevron-right"
            size={28}
            color={theme.subText}
          />
        </View>

        <View style={styles.infoRow}>
          <View
            style={[
              styles.infoPill,
              {
                backgroundColor: isDarkMode
                  ? "#111827"
                  : "rgba(255,255,255,0.82)",
              },
            ]}
          >
            <MaterialCommunityIcons
              name="account-outline"
              size={17}
              color={theme.subText}
            />
            <Text style={[styles.infoText, { color: theme.subText }]}>
              {typeof task.assignee === "object" ? (task.assignee.fullName || task.assignee.name || task.assignee.email || "Unassigned") : task.assignee}
            </Text>
          </View>

          <View
            style={[
              styles.infoPill,
              {
                backgroundColor: isDarkMode
                  ? "#111827"
                  : "rgba(255,255,255,0.82)",
              },
            ]}
          >
            <MaterialCommunityIcons
              name="calendar-clock"
              size={17}
              color={theme.subText}
            />
            <Text style={[styles.infoText, { color: theme.subText }]}>
              {task.deadline}
            </Text>
          </View>
        </View>

        <View style={styles.chipRow}>
          <View style={[styles.chip, { backgroundColor: `${statusColor}18` }]}>
            <MaterialCommunityIcons
              name={
                task.status === "Done"
                  ? "check-circle"
                  : task.status === "In Progress"
                    ? "progress-clock"
                    : "timer-sand"
              }
              size={16}
              color={statusColor}
            />
            <Text style={[styles.chipText, { color: statusColor }]}>
              {task.status}
            </Text>
          </View>

          <View
            style={[styles.chip, { backgroundColor: `${priorityColor}18` }]}
          >
            <MaterialCommunityIcons
              name="flag-outline"
              size={16}
              color={priorityColor}
            />
            <Text style={[styles.chipText, { color: priorityColor }]}>
              {task.priority}
            </Text>
          </View>
        </View>

        <TouchableOpacity activeOpacity={0.85} onPress={onPress}>
          <LinearGradient
            colors={[statusColor, BLUE]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.detailButton}
          >
            <Text style={styles.detailButtonText}>View Detail</Text>
            <MaterialCommunityIcons
              name="arrow-right"
              size={20}
              color="#FFFFFF"
            />
          </LinearGradient>
        </TouchableOpacity>
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function TasksScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);

  const dispatch = useDispatch();
  const tasks = useSelector(selectTasks);
  const currentUser = useSelector(selectCurrentUser);
  const projects = useSelector(selectProjects);
  const workspaces = useSelector(selectWorkspaces);
  const selectedWorkspaceId = useSelector(selectSelectedWorkspaceId);
  const selectedWorkspace = workspaces?.find((w) => String(w.id || w._id || w.workspaceId || "") === String(selectedWorkspaceId));
  const currentRole = selectedWorkspaceId && selectedWorkspace ? (selectedWorkspace.role || selectedWorkspace.myRole || selectedWorkspace.memberRole || "Member") : "All Workspaces";
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("All");
  const [priorityFilter, setPriorityFilter] = React.useState("All");
  const [deadlineFilter, setDeadlineFilter] = React.useState("All");
  const [projectFilter, setProjectFilter] = React.useState("All");
  const [projectMenuVisible, setProjectMenuVisible] = React.useState(false);
  const [filterModalVisible, setFilterModalVisible] = React.useState(false);
  const [taskScope, setTaskScope] = React.useState("All");
  const [visible, setVisible] = React.useState(false);
  const currentUserId = String(currentUser?.id || currentUser?._id || currentUser?.userId || "");

  React.useEffect(() => {
    dispatch(fetchWorkspaces());
    dispatch(fetchProjects());
  }, [dispatch, currentUserId]);

  React.useEffect(() => {
    if (!selectedWorkspaceId) return;
    dispatch(fetchProjects());
    dispatch(fetchTasks());
  }, [dispatch, selectedWorkspaceId, currentUserId]);

  React.useEffect(() => {
    setProjectFilter("All");
  }, [selectedWorkspaceId]);

  const workspaceProjectIds = selectedWorkspaceId
    ? projects
        .filter((project) => String(project.workspaceId || project.workspace?.id || project.workspace?._id || "") === String(selectedWorkspaceId))
        .map((project) => String(project.id))
    : [];

  const workspaceTasks = selectedWorkspaceId
    ? tasks.filter((task) => workspaceProjectIds.includes(String(task.projectId)) || String(task.workspaceId || task.project?.workspaceId || "") === String(selectedWorkspaceId))
    : [];

  const doneCount = workspaceTasks.filter((task) => task.status === "Done").length;
  const doingCount = workspaceTasks.filter(
    (task) => task.status === "In Progress",
  ).length;
  const todoCount = workspaceTasks.filter((task) => task.status === "Todo").length;

  const isTaskAssignedToMe = (task = {}) => {
    const assigneeId = task.assigneeId || task.assignee?._id || task.assignee?.id || task.userId;
    if (currentUserId && assigneeId && String(assigneeId) === currentUserId) return true;

    const myEmail = String(currentUser?.email || "").toLowerCase();
    const myName = String(currentUser?.fullName || currentUser?.name || "").toLowerCase();
    const assigneeText = getAssigneeSearchText(task);
    return Boolean((myEmail && assigneeText.includes(myEmail)) || (myName && assigneeText.includes(myName)));
  };

  const myTaskCount = workspaceTasks.filter(isTaskAssignedToMe).length;


  const visibleProjects = selectedWorkspaceId
    ? projects.filter((project) => String(project.workspaceId || project.workspace?.id || project.workspace?._id || "") === String(selectedWorkspaceId))
    : projects;

  const selectedProjectForCreate = projectFilter === "All"
    ? null
    : visibleProjects.find((project) => String(project.id) === String(projectFilter));
  const canCreateTask = isWorkspaceManagerRole(currentRole) || (selectedProjectForCreate
    ? getProjectRoleForUser(selectedProjectForCreate, currentUser) === "manager"
    : visibleProjects.some((project) => getProjectRoleForUser(project, currentUser) === "manager"));

  const selectedProjectName = projectFilter === "All"
    ? "All projects"
    : visibleProjects.find((project) => String(project.id) === String(projectFilter))?.name || "Selected project";

  const activeFilterCount = [
    status !== "All",
    priorityFilter !== "All",
    deadlineFilter !== "All",
  ].filter(Boolean).length;

  const resetAdvancedFilters = () => {
    setStatus("All");
    setPriorityFilter("All");
    setDeadlineFilter("All");
  };

  const matchDeadlineFilter = (task) => {
    if (deadlineFilter === "All") return true;
    if (!task.dueDate && (!task.deadline || task.deadline === "N/A")) return false;
    const raw = task.dueDate || task.deadline;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(date);
    target.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));

    if (deadlineFilter === "Overdue") return diffDays < 0 && task.status !== "Done";
    if (deadlineFilter === "Today") return diffDays === 0;
    if (deadlineFilter === "Week") return diffDays >= 0 && diffDays <= 7;
    return true;
  };

  const filteredTasks = workspaceTasks.filter((task) => {
    const keyword = normalizeDateSearch(search);
    const matchSearch =
      task.title.toLowerCase().includes(keyword) ||
      task.project.toLowerCase().includes(keyword) ||
      getAssigneeSearchText(task).includes(keyword) ||
      String(task.deadline || "").toLowerCase().includes(keyword) ||
      String(task.dueDate || "").toLowerCase().includes(keyword);

    const matchStatus = status === "All" || task.status === status;
    const matchPriority = priorityFilter === "All" || task.priority === priorityFilter;
    const matchProject = projectFilter === "All" || String(task.projectId || "") === String(projectFilter);
    const matchDeadline = matchDeadlineFilter(task);

    const matchScope = taskScope === "All" || isTaskAssignedToMe(task);

    return matchSearch && matchStatus && matchPriority && matchProject && matchDeadline && matchScope;
  });

  const handleCreateTask = () => {
    const hasWorkspaces = workspaces && workspaces.length > 0;

    if (!hasWorkspaces || !canCreateTask) {
      setVisible(true);
      return;
    }

    navigation.navigate("CreateTask", { workspaceId: selectedWorkspaceId, projectId: selectedProjectForCreate?.id || undefined });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 88 : 0}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <ScrollView
          style={[styles.container, { backgroundColor: theme.background }]}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          contentInsetAdjustmentBehavior="automatic"
        >
        <LinearGradient
          colors={
            isDarkMode ? theme.headerCard : ["#F0FDFA", "#ECFEFF", "#F8FAFC"]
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
          <View style={styles.headerCircleOne} />
          <View style={styles.headerCircleTwo} />

          <View>
            <Text style={[styles.title, { color: theme.text }]}>Tasks</Text>

            <Text style={[styles.subtitle, { color: theme.subText }]}>
              Theo dõi công việc của team và task của bạn
            </Text>

            <View style={styles.rolePill}>
              <MaterialCommunityIcons
                name="shield-check"
                size={18}
                color={TEAL}
              />
              <Text style={styles.roleText}>Current role: {typeof currentRole === 'object' ? (currentRole.name || currentRole.role || currentRole.value || "Member") : currentRole}</Text>
            </View>
          </View>

          <View
            style={[styles.headerIcon, { backgroundColor: theme.softWhite }]}
          >
            <MaterialCommunityIcons
              name="format-list-checks"
              size={42}
              color={TEAL}
            />
          </View>
        </LinearGradient>

        <View style={styles.statRow}>
          <LinearGradient
            colors={isDarkMode ? theme.blueCard : ["#EFF6FF", "#DBEAFE"]}
            style={styles.statBox}
          >
            <MaterialCommunityIcons
              name="clipboard-list-outline"
              size={28}
              color={BLUE}
            />
            <Text style={[styles.statNumber, { color: theme.text }]}>
              {workspaceTasks.length}
            </Text>
            <Text style={[styles.statLabel, { color: theme.subText }]}>
              All
            </Text>
          </LinearGradient>

          <LinearGradient
            colors={isDarkMode ? theme.orangeCard : ["#FFF7ED", "#FEF3C7"]}
            style={styles.statBox}
          >
            <MaterialCommunityIcons
              name="timer-sand"
              size={28}
              color={ORANGE}
            />
            <Text style={[styles.statNumber, { color: theme.text }]}>
              {todoCount}
            </Text>
            <Text style={[styles.statLabel, { color: theme.subText }]}>
              Todo
            </Text>
          </LinearGradient>

          <LinearGradient
            colors={isDarkMode ? theme.tealCard : ["#F0FDFA", "#CCFBF1"]}
            style={styles.statBox}
          >
            <MaterialCommunityIcons
              name="progress-clock"
              size={28}
              color={TEAL}
            />
            <Text style={[styles.statNumber, { color: theme.text }]}>
              {doingCount}
            </Text>
            <Text style={[styles.statLabel, { color: theme.subText }]}>
              Doing
            </Text>
          </LinearGradient>

          <LinearGradient
            colors={isDarkMode ? theme.greenCard : ["#F0FDF4", "#DCFCE7"]}
            style={styles.statBox}
          >
            <MaterialCommunityIcons
              name="check-circle"
              size={28}
              color={GREEN}
            />
            <Text style={[styles.statNumber, { color: theme.text }]}>
              {doneCount}
            </Text>
            <Text style={[styles.statLabel, { color: theme.subText }]}>
              Done
            </Text>
          </LinearGradient>
        </View>

        <Button
          mode="contained"
          icon="plus"
          buttonColor={BLUE}
          textColor="#FFFFFF"
          onPress={handleCreateTask}
          style={styles.createButton}
          contentStyle={styles.buttonContent}
        >
          Create Task
        </Button>

        <SegmentedButtons
          value={taskScope}
          onValueChange={setTaskScope}
          buttons={[
            { value: "All", label: `All Tasks (${workspaceTasks.length})` },
            { value: "Mine", label: `My Tasks (${myTaskCount})` },
          ]}
          style={styles.scopeSegment}
        />

        <Searchbar
          placeholder="Search task, project, member or date"
          value={search}
          onChangeText={setSearch}
          style={[styles.search, { backgroundColor: theme.surface }]}
          inputStyle={{ color: theme.text }}
          placeholderTextColor={theme.subText}
          iconColor={TEAL}
        />

        <View style={styles.filterActionRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setFilterModalVisible(true)}
            style={[
              styles.filterButton,
              { backgroundColor: theme.surface, borderColor: theme.cardBorder },
            ]}
          >
            <View style={styles.filterButtonLeft}>
              <MaterialCommunityIcons name="filter-variant" size={24} color={TEAL} />
              <Text style={[styles.filterButtonText, { color: theme.text }]}>
                Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
              </Text>
            </View>
            <MaterialCommunityIcons name="tune-variant" size={22} color={theme.subText} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setProjectMenuVisible(true)}
            style={[
              styles.filterDropdown,
              { backgroundColor: theme.surface, borderColor: theme.cardBorder },
            ]}
          >
            <View style={styles.filterDropdownLeft}>
              <MaterialCommunityIcons name="folder-outline" size={22} color={TEAL} />
              <Text style={[styles.filterDropdownText, { color: theme.text }]} numberOfLines={1}>
                {selectedProjectName}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-down" size={24} color={theme.subText} />
          </TouchableOpacity>

          <AppPickerModal
            visible={projectMenuVisible}
            title="Chọn project"
            theme={theme}
            items={[{ id: "All", name: "All projects" }, ...visibleProjects]}
            selectedValue={projectFilter}
            getLabel={(item) => item.name}
            getValue={(item) => item.id}
            icon="folder-outline"
            onDismiss={() => setProjectMenuVisible(false)}
            onSelect={(item, id) => {
              setProjectFilter(String(id));
              setProjectMenuVisible(false);
            }}
          />
        </View>

        <Modal
          visible={filterModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setFilterModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              activeOpacity={1}
              style={styles.modalBackdrop}
              onPress={() => setFilterModalVisible(false)}
            />
            <View style={[styles.filterSheet, { backgroundColor: theme.surface }]}>
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <View>
                  <Text style={[styles.sheetTitle, { color: theme.text }]}>Filters</Text>
                  <Text style={[styles.sheetSubtitle, { color: theme.subText }]}>Status, priority và deadline</Text>
                </View>
                <TouchableOpacity onPress={() => setFilterModalVisible(false)} style={styles.closeButton}>
                  <MaterialCommunityIcons name="close" size={24} color={theme.subText} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.filterLabel, { color: theme.text }]}>Status</Text>
              <SegmentedButtons
                value={status}
                onValueChange={setStatus}
                buttons={[
                  { value: "All", label: "All" },
                  { value: "Todo", label: "Todo" },
                  { value: "In Progress", label: "Doing" },
                  { value: "Done", label: "Done" },
                ]}
                style={styles.sheetSegment}
              />

              <Text style={[styles.filterLabel, { color: theme.text }]}>Priority</Text>
              <SegmentedButtons
                value={priorityFilter}
                onValueChange={setPriorityFilter}
                buttons={[
                  { value: "All", label: "All" },
                  { value: "Low", label: "Low" },
                  { value: "Medium", label: "Medium" },
                  { value: "High", label: "High" },
                ]}
                style={styles.sheetSegment}
              />

              <Text style={[styles.filterLabel, { color: theme.text }]}>Deadline</Text>
              <SegmentedButtons
                value={deadlineFilter}
                onValueChange={setDeadlineFilter}
                buttons={[
                  { value: "All", label: "All" },
                  { value: "Today", label: "Today" },
                  { value: "Week", label: "7 Days" },
                  { value: "Overdue", label: "Overdue" },
                ]}
                style={styles.sheetSegment}
              />

              <View style={styles.sheetActions}>
                <Button mode="outlined" onPress={resetAdvancedFilters} style={styles.sheetActionButton}>
                  Reset
                </Button>
                <Button
                  mode="contained"
                  buttonColor={BLUE}
                  textColor="#FFFFFF"
                  onPress={() => setFilterModalVisible(false)}
                  style={styles.sheetActionButton}
                >
                  Apply
                </Button>
              </View>
            </View>
          </View>
        </Modal>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Task List
          </Text>
          <Text style={[styles.totalText, { color: theme.subText }]}>
            {filteredTasks.length} tasks
          </Text>
        </View>

        {filteredTasks.map((task) => (
          <TaskColorCard
            key={task.id}
            task={task}
            theme={theme}
            isDarkMode={isDarkMode}
            onPress={() =>
              navigation.navigate("TaskDetail", { taskId: task.id })
            }
          />
        ))}
        </ScrollView>
      </TouchableWithoutFeedback>

      <Snackbar visible={visible} onDismiss={() => setVisible(false)}>
        Bạn không có quyền tạo task.
      </Snackbar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 18,
    paddingBottom: 220,
  },
  headerCard: {
    borderRadius: 30,
    padding: 22,
    marginBottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 5,
  },
  headerCircleOne: {
    position: "absolute",
    right: -38,
    bottom: -42,
    width: 160,
    height: 130,
    borderRadius: 90,
    backgroundColor: "rgba(14,165,168,0.12)",
  },
  headerCircleTwo: {
    position: "absolute",
    left: -42,
    top: -50,
    width: 150,
    height: 120,
    borderRadius: 80,
    backgroundColor: "rgba(37,99,235,0.1)",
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
    backgroundColor: "rgba(14,165,168,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  roleText: {
    marginLeft: 6,
    color: TEAL,
    fontWeight: "800",
  },
  headerIcon: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: "center",
    justifyContent: "center",
  },
  statRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  statNumber: {
    fontSize: 22,
    fontWeight: "900",
    marginTop: 5,
  },
  statLabel: {
    fontWeight: "800",
    fontSize: 12,
  },
  createButton: {
    borderRadius: 18,
    marginBottom: 14,
  },
  buttonContent: {
    paddingVertical: 8,
  },
  search: {
    borderRadius: 22,
    marginBottom: 14,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  scopeSegment: {
    marginBottom: 14,
  },
  segment: {
    marginBottom: 20,
  },
  filterActionRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  filterButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  filterButtonLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  filterButtonText: {
    flexShrink: 1,
    marginLeft: 8,
    fontSize: 15,
    fontWeight: "900",
  },

  filterDropdown: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  filterDropdownLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  filterDropdownText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
    fontSize: 15,
    fontWeight: "900",
  },
  projectMenuContent: {
    borderRadius: 18,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,23,42,0.45)",
  },
  filterSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(100,116,139,0.35)",
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 26,
    fontWeight: "900",
  },
  sheetSubtitle: {
    marginTop: 3,
    fontWeight: "700",
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(148,163,184,0.12)",
  },
  filterLabel: {
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 8,
  },
  sheetSegment: {
    marginBottom: 16,
  },
  sheetActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  sheetActionButton: {
    flex: 1,
    borderRadius: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 26,
    fontWeight: "900",
  },
  totalText: {
    fontWeight: "800",
  },
  taskCard: {
    borderRadius: 26,
    padding: 18,
    marginBottom: 16,
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.13,
    shadowRadius: 14,
    elevation: 4,
  },
  taskAccent: {
    position: "absolute",
    top: 16,
    left: 18,
    width: 46,
    height: 5,
    borderRadius: 999,
  },
  taskTop: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
  },
  taskIconBox: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: "center",
    justifyContent: "center",
  },
  taskContent: {
    flex: 1,
    marginLeft: 14,
  },
  taskTitle: {
    fontSize: 19,
    fontWeight: "900",
  },
  projectRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  taskProject: {
    marginLeft: 5,
    fontWeight: "700",
  },
  infoRow: {
    flexDirection: "row",
    marginTop: 16,
    flexWrap: "wrap",
  },
  infoPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 8,
    marginBottom: 8,
  },
  infoText: {
    marginLeft: 5,
    fontWeight: "800",
  },
  chipRow: {
    flexDirection: "row",
    marginTop: 6,
    flexWrap: "wrap",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: {
    fontWeight: "900",
    marginLeft: 5,
  },
  detailButton: {
    marginTop: 8,
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 18,
  },
  detailButtonText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 15,
    marginRight: 8,
  },
});
