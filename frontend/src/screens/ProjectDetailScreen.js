import React from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ScrollView,
  StyleSheet,
  View,
  TouchableOpacity,
  Alert,
  Modal,
  ActivityIndicator,
} from "react-native";
import { Text, Button, TextInput } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import {
  deleteProjectThunk,
  fetchProjects,
  fetchTasks,
  selectCurrentUser,
  selectProjects,
  selectTasks,
  selectWorkspaces,
  fetchWorkspaces,
  updateProjectThunk,
  inviteProjectByEmailThunk,
  inviteExistingMemberThunk,
  removeProjectMemberThunk,
  changeProjectMemberRoleThunk,
  setSelectedWorkspace,
} from "../redux-thunk";
import { apiRequest } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const CYAN = "#06B6D4";
const GREEN = "#16A34A";
const ORANGE = "#F97316";
const RED = "#EF4444";

const normalizeSearchText = (value = "") =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

function InfoBox({ icon, label, value, color, colors, theme }) {
  return (
    <LinearGradient colors={colors} style={styles.infoBox}>
      <MaterialCommunityIcons name={icon} size={28} color={color} />
      <Text style={[styles.infoValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.infoLabel, { color: theme.subText }]}>{label}</Text>
    </LinearGradient>
  );
}

function getMemberId(member = {}) {
  const userId = member.userId;
  if (userId && typeof userId === "object") return userId._id || userId.id || userId.userId;
  return userId || member.user?.id || member.user?._id || member.id || member._id || member.memberId;
}

function getMemberEmail(member = {}) {
  const user = member.userId && typeof member.userId === "object" ? member.userId : member.user || {};
  return String(member.email || member.mail || user.email || "").trim();
}

function isEmailText(value = "") {
  return String(value || "").includes("@");
}

function looksLikeObjectId(value = "") {
  return /^[a-f0-9]{24}$/i.test(String(value || ""));
}

function isGoodDisplayName(value = "") {
  const text = String(value || "").trim();
  return Boolean(text && text !== "Unknown user" && !isEmailText(text) && !looksLikeObjectId(text));
}

function getMemberName(member = {}) {
  const user = member.userId && typeof member.userId === "object" ? member.userId : member.user || {};
  const candidates = [member.fullName, member.name, member.displayName, user.fullName, user.name, user.displayName];
  const goodName = candidates.find(isGoodDisplayName);
  return goodName || getMemberEmail(member) || candidates.find(Boolean) || "Unknown user";
}

function getMemberRole(member = {}) {
  return member.projectRole || member.memberRole || member.role || member.permission || member.membership?.role || "member";
}

function sameId(a, b) {
  return a && b && String(a) === String(b);
}

function sameEmail(a, b) {
  return Boolean(a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase());
}

function getEntityId(value) {
  if (!value) return "";
  if (typeof value === "object") return value._id || value.id || value.userId || "";
  return value;
}

function getProjectWorkspaceId(project = {}) {
  return project.workspaceId || project.workspace?.id || project.workspace?._id || project.workspace?.workspaceId || null;
}

function getWorkspaceName(workspace = {}) {
  return workspace.name || workspace.title || workspace.workspaceName || "Untitled Workspace";
}

function isWorkspaceAdmin(workspace = {}) {
  const rawRole = workspace.role || workspace.memberRole || workspace.myRole || workspace.userRole || workspace.permission || workspace.membership?.role;
  const role = String(rawRole || "").toLowerCase();
  if (role) return ["admin", "owner", "workspace_admin", "administrator"].includes(role);
  return workspace.isOwner === true || workspace.isAdmin === true;
}

function getProjectRoleForUser(project = {}, currentUser = {}) {
  const userId = currentUser.id || currentUser._id || currentUser.userId;
  const email = currentUser.email;
  const members = [
    ...(Array.isArray(project.memberDetails) ? project.memberDetails : []),
    ...(Array.isArray(project.members) ? project.members : []),
  ];

  const me = members.find((member = {}) => {
    const memberId = getMemberId(member);
    const memberEmail = getMemberEmail(member);
    return sameId(memberId, userId) || sameEmail(memberEmail, email);
  });

  return String(me?.projectRole || me?.memberRole || me?.role || "").toLowerCase();
}

function isProjectOwner(project = {}, currentUser = {}) {
  const userId = currentUser.id || currentUser._id || currentUser.userId;
  const ownerId = getEntityId(project.ownerId || project.createdBy || project.creatorId || project.owner);
  return sameId(ownerId, userId);
}

function mergeMember(map, member = {}) {
  const id = getMemberId(member);
  const email = getMemberEmail(member);
  if (!id && !email) return;

  const emailKey = email
    ? Object.keys(map).find((key) => String(map[key]?.email || "").toLowerCase() === email.toLowerCase())
    : null;
  const key = String(emailKey || id || email);
  const current = map[key] || {};

  const incomingName = getMemberName(member);
  const currentName = getMemberName(current);
  const bestName = isGoodDisplayName(incomingName)
    ? incomingName
    : isGoodDisplayName(currentName)
      ? currentName
      : incomingName !== "Unknown user"
        ? incomingName
        : currentName;

  // Workspace member API also has a "role" field, but that is workspace role.
  // Once a project role already exists in the map, do not overwrite it with workspace role.
  const incomingProjectRole = member.projectRole || member.memberRole || (!current.projectRole ? member.role : undefined);
  const projectRole = incomingProjectRole || current.projectRole || current.memberRole || current.role || "member";

  map[key] = {
    ...current,
    ...member,
    id: id || getMemberId(current) || key,
    userId: id || getMemberId(current) || key,
    fullName: bestName,
    name: isGoodDisplayName(member.name || member.fullName)
      ? (member.name || member.fullName)
      : isGoodDisplayName(current.name || current.fullName)
        ? (current.name || current.fullName)
        : bestName,
    email: email || current.email || "",
    workspaceRole: member.workspaceRole || current.workspaceRole || "member",
    status: member.status || current.status || "member",
    role: projectRole,
    projectRole,
    memberRole: projectRole,
  };
}

function buildProjectMembers(project = {}) {
  const map = {};

  if (Array.isArray(project.memberDetails)) project.memberDetails.forEach((member) => mergeMember(map, member));
  if (Array.isArray(project.members)) {
    project.members.forEach((member) => {
      if (member && typeof member === "object") mergeMember(map, member);
      else if (member) mergeMember(map, { id: String(member), fullName: "Unknown user" });
    });
  }
  if (Array.isArray(project.memberIds)) project.memberIds.forEach((id) => mergeMember(map, { id, fullName: "Unknown user" }));
  const invitations = Array.isArray(project.memberInvitations) ? project.memberInvitations : Array.isArray(project.invitations) ? project.invitations : [];
  invitations
    .filter((invite) => invite.status === "accepted" || invite.userId || invite.memberId || invite.email)
    .forEach((invite) => mergeMember(map, { ...invite, id: invite.userId || invite.memberId || invite.id }));

  return Object.values(map);
}


function isSameMember(left = {}, right = {}) {
  const leftId = getMemberId(left);
  const rightId = getMemberId(right);
  const leftEmail = getMemberEmail(left).toLowerCase();
  const rightEmail = getMemberEmail(right).toLowerCase();
  return Boolean((leftId && rightId && String(leftId) === String(rightId)) || (leftEmail && rightEmail && leftEmail === rightEmail));
}

async function fetchWorkspaceMembers(workspaceId) {
  if (!workspaceId) return [];
  try {
    const data = await apiRequest(`/api/iam/workspaces/${workspaceId}/members`);
    const list = Array.isArray(data) ? data : data?.members || data?.items || data?.users || data?.data || [];
    return list.map((member) => ({
      ...member,
      id: getMemberId(member),
      fullName: getMemberName(member),
      name: getMemberName(member),
      email: getMemberEmail(member),
      workspaceRole: member.workspaceRole || member.role || member.memberRole || "member",
      projectRole: undefined,
    }));
  } catch (error) {
    throw error || new Error("Không lấy được member trong workspace");
  }
}

function getTaskAssigneeLabel(task = {}) {
  if (typeof task.assignee === "object" && task.assignee) {
    return task.assignee.fullName || task.assignee.name || task.assignee.email || "Unassigned";
  }
  return task.assigneeName || task.assignee || "Unassigned";
}

function getTaskProjectLabel(task = {}) {
  if (typeof task.project === "object" && task.project) {
    return task.project.name || task.project.title || task.project.projectName || "No project";
  }
  return task.projectName || task.project || "No project";
}

function ProjectTaskCard({ task, onPress, theme, isDarkMode }) {
  const statusColor =
    task.status === "Done"
      ? GREEN
      : task.status === "In Progress"
        ? TEAL
        : ORANGE;

  const priorityColor =
    task.priority === "High"
      ? RED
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

        <View
          style={[styles.taskIconBox, { backgroundColor: `${statusColor}18` }]}
        >
          <MaterialCommunityIcons
            name="clipboard-check-outline"
            size={30}
            color={statusColor}
          />
        </View>

        <View style={styles.taskContent}>
          <Text style={[styles.taskTitle, { color: theme.text }]}>
            {task.title}
          </Text>

          <Text style={[styles.taskSubtitle, { color: theme.subText }]}>
            Project: {getTaskProjectLabel(task)}
          </Text>
          <Text style={[styles.taskSubtitle, { color: theme.subText }]}>
            Assignee: {getTaskAssigneeLabel(task)} • Deadline: {task.deadline}
          </Text>

          <View style={styles.chipRow}>
            <View
              style={[
                styles.smallChip,
                { backgroundColor: `${statusColor}18` },
              ]}
            >
              <Text style={[styles.smallChipText, { color: statusColor }]}>
                {task.status}
              </Text>
            </View>

            <View
              style={[
                styles.smallChip,
                { backgroundColor: `${priorityColor}18` },
              ]}
            >
              <Text style={[styles.smallChipText, { color: priorityColor }]}>
                {task.priority}
              </Text>
            </View>
          </View>
        </View>

        <MaterialCommunityIcons
          name="chevron-right"
          size={26}
          color={theme.subText}
        />
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function ProjectDetailScreen({ route, navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);

  const { projectId, workspaceId: routeWorkspaceId, workspaceName: routeWorkspaceName } = route.params || {};
  const dispatch = useDispatch();
  const projects = useSelector(selectProjects);
  const tasks = useSelector(selectTasks);
  const workspaces = useSelector(selectWorkspaces);
  const currentUser = useSelector(selectCurrentUser);
  const currentUserId = currentUser?.id || currentUser?._id || currentUser?.userId;
  const [inviteKeyword, setInviteKeyword] = React.useState("");
  const [workspaceMemberModalVisible, setWorkspaceMemberModalVisible] = React.useState(false);
  const [workspaceMemberCandidates, setWorkspaceMemberCandidates] = React.useState([]);
  const [selectedWorkspaceMemberIds, setSelectedWorkspaceMemberIds] = React.useState([]);
  const [loadingWorkspaceMembers, setLoadingWorkspaceMembers] = React.useState(false);
  const [addingWorkspaceMembers, setAddingWorkspaceMembers] = React.useState(false);
  const [memberModalVisible, setMemberModalVisible] = React.useState(false);
  const [modalMembers, setModalMembers] = React.useState([]);
  const [loadingModalMembers, setLoadingModalMembers] = React.useState(false);
  const [editModalVisible, setEditModalVisible] = React.useState(false);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [editStatus, setEditStatus] = React.useState("Planning");
  const project = projects.find((item) => String(item.id) === String(projectId)) || {
    id: "",
    name: "Project not found",
    description: "Không tìm thấy project hoặc database chưa có dữ liệu.",
    status: "Planning",
    progress: 0,
    members: 0,
    deadline: "N/A",
  };
  const projectWorkspaceId = getProjectWorkspaceId(project) || routeWorkspaceId;
  const projectWorkspace = workspaces.find((item) => String(item.id || item._id || item.workspaceId) === String(projectWorkspaceId));
  const projectWorkspaceName = project.workspaceName || routeWorkspaceName || (projectWorkspace ? getWorkspaceName(projectWorkspace) : "Không xác định");
  const currentProjectRole = getProjectRoleForUser(project, currentUser);
  const isOwner = isProjectOwner(project, currentUser);
  const isProjectMember = Boolean(currentProjectRole) || isOwner;
  const isWorkspaceAdminForProject =
    isWorkspaceAdmin(projectWorkspace) ||
    sameId(getEntityId(projectWorkspace?.ownerId || projectWorkspace?.createdBy || projectWorkspace?.adminId || projectWorkspace?.owner), currentUserId);
  const isProjectManager = currentProjectRole === "manager";
  const canEditProject = isProjectMember && (isOwner || isWorkspaceAdminForProject || isProjectManager);
  const canDeleteProject = isProjectMember && (isOwner || isWorkspaceAdminForProject);
  const canManageProjectMembers = isProjectMember && (isWorkspaceAdminForProject || isProjectManager);
  const canChangeDoneStatus = canEditProject;

  const enrichMembersWithCurrentUser = React.useCallback((members = []) => {
    const meId = currentUser?.id || currentUser?._id || currentUser?.userId;
    const meEmail = String(currentUser?.email || "").toLowerCase();
    return members.map((member) => {
      const memberId = getMemberId(member);
      const memberEmail = getMemberEmail(member).toLowerCase();
      const isMe = sameId(memberId, meId) || (meEmail && memberEmail === meEmail);
      if (!isMe) return member;
      return {
        ...member,
        id: memberId || meId,
        userId: memberId || meId,
        fullName: member.fullName && member.fullName !== "Unknown user" ? member.fullName : (currentUser.fullName || currentUser.name || currentUser.email || "Current user"),
        name: member.name && member.name !== "Unknown user" ? member.name : (currentUser.name || currentUser.fullName || currentUser.email || "Current user"),
        email: member.email || currentUser.email || "",
      };
    });
  }, [currentUser]);

  const projectMembersCount = enrichMembersWithCurrentUser(buildProjectMembers(project)).length || Number(project.members || 0);
  const projectTasks = tasks.filter((task) => String(task.projectId) === String(project.id) || getTaskProjectLabel(task) === project.name);
  const doneTasks = projectTasks.filter(
    (task) => task.status === "Done",
  ).length;
  const pendingTasks = projectTasks.length - doneTasks;

  const refreshProjects = async () => {
    await Promise.all([
      dispatch(fetchProjects()).unwrap().catch(() => null),
      project.id ? dispatch(fetchTasks(project.id)).unwrap().catch(() => null) : Promise.resolve(),
    ]);
  };

  const openMembersModal = async () => {
    setMemberModalVisible(true);
    setModalMembers(enrichMembersWithCurrentUser(buildProjectMembers(project)));

    if (!project.id) return;
    try {
      setLoadingModalMembers(true);
      const data = await apiRequest(`/api/core/projects/${project.id}`, { headers: projectWorkspaceId ? { "x-workspace-id": projectWorkspaceId } : undefined });
      const freshProject = data?.project || data || project;
      const memberMap = {};
      enrichMembersWithCurrentUser(buildProjectMembers(freshProject)).forEach((member) => mergeMember(memberMap, member));

      if (projectWorkspaceId) {
        try {
          const workspaceData = await apiRequest(`/api/iam/workspaces/${projectWorkspaceId}/members`);
          const workspaceList = Array.isArray(workspaceData) ? workspaceData : workspaceData?.members || workspaceData?.items || [];
          workspaceList.forEach((user) => {
            const userId = getMemberId(user);
            const userEmail = getMemberEmail(user).toLowerCase();
            const isInProject = Object.values(memberMap).some((member) => {
              const memberId = getMemberId(member);
              const memberEmail = getMemberEmail(member).toLowerCase();
              return (userId && memberId && String(userId) === String(memberId)) || (userEmail && memberEmail && userEmail === memberEmail);
            });
            if (isInProject) mergeMember(memberMap, user);
          });
        } catch (error) {
          console.log("Load workspace members for project modal error:", error);
        }
      }

      await Promise.all(
        Object.keys(memberMap).map(async (key) => {
          const existing = memberMap[key];
          const id = getMemberId(existing);
          const name = getMemberName(existing);
          const hasGoodName = name && name !== "Unknown user" && !String(name).includes("@");
          if (!id || (hasGoodName && getMemberEmail(existing))) return;
          try {
            const userData = await apiRequest(`/api/iam/users/${id}`);
            mergeMember(memberMap, userData?.user || userData || existing);
          } catch (error) {
            mergeMember(memberMap, existing);
          }
        }),
      );

      setModalMembers(Object.values(memberMap));
    } catch (error) {
      console.log("Load project members error:", error);
    } finally {
      setLoadingModalMembers(false);
    }
  };

  React.useEffect(() => {
    if (projectId) {
      dispatch(fetchWorkspaces()).catch?.(() => null);
      dispatch(fetchProjects()).catch?.(() => null);
    }
  }, [dispatch, projectId]);

  React.useEffect(() => {
    if (projectWorkspaceId) {
      dispatch(setSelectedWorkspace(projectWorkspaceId));
      dispatch(fetchProjects()).catch?.(() => null);
      if (projectId) dispatch(fetchTasks(projectId)).catch?.(() => null);
    }
  }, [dispatch, projectWorkspaceId, projectId]);

  const openWorkspaceMemberPicker = async () => {
    if (!projectWorkspaceId) {
      Alert.alert("Thiếu workspace", "Project này chưa có workspaceId nên không thể lấy member trong workspace.");
      return;
    }

    setWorkspaceMemberModalVisible(true);
    setSelectedWorkspaceMemberIds([]);
    setLoadingWorkspaceMembers(true);

    try {
      const [freshProjectResult, workspaceMembers] = await Promise.all([
        project.id ? apiRequest(`/api/core/projects/${project.id}`, { headers: projectWorkspaceId ? { "x-workspace-id": projectWorkspaceId } : undefined }).catch(() => project) : Promise.resolve(project),
        fetchWorkspaceMembers(projectWorkspaceId),
      ]);

      const freshProject = freshProjectResult?.project || freshProjectResult || project;
      const projectMembers = enrichMembersWithCurrentUser(buildProjectMembers(freshProject));
      const candidates = workspaceMembers.filter((member) => {
        const memberId = getMemberId(member);
        const email = getMemberEmail(member).toLowerCase();
        if (sameId(memberId, currentUserId) || (email && currentUser?.email && email === String(currentUser.email).toLowerCase())) {
          return false;
        }
        return !projectMembers.some((projectMember) => isSameMember(projectMember, member));
      });

      setWorkspaceMemberCandidates(candidates);
    } catch (error) {
      setWorkspaceMemberCandidates([]);
      Alert.alert("Không lấy được workspace members", error.message || "Vui lòng kiểm tra lại API workspace members.");
    } finally {
      setLoadingWorkspaceMembers(false);
    }
  };

  const toggleWorkspaceMemberSelect = (member) => {
    const key = String(getMemberId(member) || getMemberEmail(member));
    if (!key) return;
    setSelectedWorkspaceMemberIds((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleAddWorkspaceMembersToProject = async () => {
    const selectedMembers = workspaceMemberCandidates.filter((member) =>
      selectedWorkspaceMemberIds.includes(String(getMemberId(member) || getMemberEmail(member))),
    );

    if (selectedMembers.length === 0) {
      Alert.alert("Chưa chọn thành viên", "Vui lòng chọn ít nhất 1 member trong workspace.");
      return;
    }

    try {
      setAddingWorkspaceMembers(true);
      for (const member of selectedMembers) {
        await dispatch(inviteExistingMemberThunk({
          projectId: project.id,
          workspaceId: projectWorkspaceId,
          userId: getMemberId(member),
          memberId: getMemberId(member),
          fullName: getMemberName(member),
          name: getMemberName(member),
          email: getMemberEmail(member),
          role: "member",
        })).unwrap();
      }

      setWorkspaceMemberModalVisible(false);
      setSelectedWorkspaceMemberIds([]);
      await refreshProjects();
      Alert.alert("Thành công", `Đã thêm ${selectedMembers.length} member từ workspace vào project.`);
    } catch (error) {
      Alert.alert("Không thêm được member", error.message || "Backend chưa hỗ trợ thêm member từ workspace vào project.");
    } finally {
      setAddingWorkspaceMembers(false);
    }
  };

  const handleInviteMember = async () => {
    const keyword = inviteKeyword.trim();
    if (!keyword) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập tên người dùng hoặc email cần mời.");
      return;
    }

    try {
      if (keyword.includes("@")) {
        await dispatch(inviteProjectByEmailThunk({ projectId: project.id, workspaceId: projectWorkspaceId, email: keyword })).unwrap();
        Alert.alert("Đã gửi lời mời", "Tài khoản có email này sẽ thấy lời mời trong Notifications sau khi đăng nhập.");
      } else {
        await dispatch(inviteExistingMemberThunk({ projectId: project.id, workspaceId: projectWorkspaceId, fullName: keyword })).unwrap();
        Alert.alert("Đã thêm thành viên", "Người dùng đã được thêm vào project và có thể được chọn khi tạo task.");
      }

      setInviteKeyword("");
      await refreshProjects();
    } catch (error) {
      Alert.alert("Không mời được", error.message || "Hãy nhập đúng họ tên hoặc email đã đăng ký.");
    }
  };

  const refreshProjectMembers = async () => {
    await refreshProjects();
    if (!project.id) return;
    try {
      const data = await apiRequest(`/api/core/projects/${project.id}`, { headers: projectWorkspaceId ? { "x-workspace-id": projectWorkspaceId } : undefined });
      setModalMembers(enrichMembersWithCurrentUser(buildProjectMembers(data?.project || data || project)));
    } catch {
      setModalMembers((prev) => [...prev]);
    }
  };

  const handleRemoveProjectMember = (member) => {
    if (!canManageProjectMembers) {
      Alert.alert("Không có quyền", "Bạn không có quyền remove member khỏi project.");
      return;
    }
    const memberId = getMemberId(member);
    const email = getMemberEmail(member);
    const name = getMemberName(member);
    if (!project.id || (!memberId && !email)) {
      Alert.alert("Thiếu thông tin", "Không tìm thấy memberId/email để remove.");
      return;
    }
    if (sameId(memberId, currentUserId) || (email && currentUser?.email && email.toLowerCase() === String(currentUser.email).toLowerCase())) {
      Alert.alert("Không thể remove", "Bạn không nên tự remove chính mình khỏi project.");
      return;
    }

    Alert.alert("Remove project member", `Bạn có chắc muốn remove ${name} khỏi project này không?`, [
      { text: "Hủy", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await dispatch(removeProjectMemberThunk({ projectId: project.id, workspaceId: projectWorkspaceId, memberId, email })).unwrap();
            setModalMembers((prev) => prev.filter((item) => {
              const itemId = getMemberId(item);
              const itemEmail = getMemberEmail(item).toLowerCase();
              return !(sameId(itemId, memberId) || (email && itemEmail === email.toLowerCase()));
            }));
            await refreshProjectMembers();
            Alert.alert("Thành công", "Đã remove member khỏi project.");
          } catch (error) {
            Alert.alert("Không remove được", error.message || "Backend hiện có thể chưa hỗ trợ endpoint remove project member.");
          }
        },
      },
    ]);
  };

  const handleChangeProjectMemberRole = (member) => {
    if (!canManageProjectMembers) {
      Alert.alert("Không có quyền", "Bạn không có quyền đổi role member trong project.");
      return;
    }
    const memberId = getMemberId(member);
    const email = getMemberEmail(member);
    const currentRole = getMemberRole(member);
    if (!project.id || (!memberId && !email)) {
      Alert.alert("Thiếu thông tin", "Không tìm thấy memberId/email để đổi role.");
      return;
    }

    const roleOptions = ["member", "manager"];
    Alert.alert(
      "Change project role",
      `${getMemberName(member)} • current: ${currentRole}`,
      [
        { text: "Hủy", style: "cancel" },
        ...roleOptions.map((role) => ({
          text: role.toUpperCase(),
          onPress: async () => {
            try {
              await dispatch(changeProjectMemberRoleThunk({ projectId: project.id, workspaceId: projectWorkspaceId, memberId, email, role })).unwrap();
              setModalMembers((prev) => prev.map((item) => {
                const itemId = getMemberId(item);
                const itemEmail = getMemberEmail(item).toLowerCase();
                if (sameId(itemId, memberId) || (email && itemEmail === email.toLowerCase())) {
                  return { ...item, role, projectRole: role, memberRole: role };
                }
                return item;
              }));
              await refreshProjectMembers();
              Alert.alert("Thành công", `Đã đổi role thành ${role}.`);
            } catch (error) {
              Alert.alert("Chưa đổi được role", error.message || "Backend hiện có thể chưa hỗ trợ endpoint đổi role project member.");
            }
          },
        })),
      ],
    );
  };

  const handleEditProject = () => {
    if (!canEditProject) {
      Alert.alert("Không có quyền", "Bạn không có quyền sửa project.");
      return;
    }

    if (!project.id) {
      Alert.alert("Lỗi", "Không tìm thấy projectId để sửa.");
      return;
    }

    setEditName(project.name || "");
    setEditDescription(project.description || "");
    setEditStatus(project.status || "Planning");
    setEditModalVisible(true);
  };

  const handleSaveEditProject = async () => {
    const name = editName.trim();
    if (!name) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập tên project.");
      return;
    }

    if (project.status === "Done" && editStatus !== "Done" && !canChangeDoneStatus) {
      Alert.alert("Không có quyền", "Project đã Done thì chỉ owner, workspace admin hoặc project manager mới được đổi trạng thái.");
      return;
    }

    try {
      await dispatch(
        updateProjectThunk({
          id: project.id,
          workspaceId: projectWorkspaceId,
          name,
          description: editDescription.trim(),
          status: editStatus,
          visibility: project.visibility || "private",
        }),
      ).unwrap();
      await refreshProjects();
      setEditModalVisible(false);
      Alert.alert("Thành công", "Project đã được cập nhật.");
    } catch (error) {
      console.log("Edit project error:", error);
      Alert.alert("Không sửa được project", error.message || "API sửa project thất bại");
    }
  };

  const handleMarkProjectDone = () => {
    if (!canChangeDoneStatus) {
      Alert.alert("Không có quyền", "Chỉ owner, workspace admin hoặc project manager mới được chuyển project sang Done.");
      return;
    }

    if (project.status === "Done") {
      Alert.alert("Thông báo", "Project này đã Done rồi.");
      return;
    }

    Alert.alert("Hoàn thành project", "Bạn có chắc muốn chuyển project này sang Done không?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Done",
        onPress: async () => {
          try {
            await dispatch(updateProjectThunk({ 
              id: project.id, 
              workspaceId: projectWorkspaceId,
              status: "Done",
              name: project.name || "",
              description: project.description || "",
              visibility: project.visibility || "private"
            })).unwrap();
            await refreshProjects();
            Alert.alert("Thành công", "Project đã chuyển sang Done.");
          } catch (error) {
            Alert.alert("Không cập nhật được project", error.message || "API cập nhật project thất bại");
          }
        },
      },
    ]);
  };

  const handleDeleteProject = () => {
    if (!canDeleteProject) {
      Alert.alert("Không có quyền", "Bạn không có quyền xóa project.");
      return;
    }

    if (!project.id) {
      Alert.alert("Lỗi", "Không tìm thấy projectId để xóa.");
      return;
    }

    Alert.alert("Xóa project", "Bạn có chắc muốn xóa project này không?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          try {
            await dispatch(deleteProjectThunk({ id: project.id, workspaceId: projectWorkspaceId })).unwrap();
            await refreshProjects();
            Alert.alert("Thành công", "Project đã được xóa khỏi MongoDB.", [
              { text: "OK", onPress: () => navigation.goBack() },
            ]);
          } catch (error) {
            console.log("Delete project error:", error);
            Alert.alert("Không xóa được project", error.message || "API xóa project thất bại");
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={isDarkMode ? theme.tealCard : ["#ECFEFF", "#EFF6FF", "#F8FAFC"]}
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
        <View style={styles.circleOne} />
        <View style={styles.circleTwo} />

        <View style={styles.headerTop}>
          <View
            style={[styles.headerIcon, { backgroundColor: theme.softWhite }]}
          >
            <MaterialCommunityIcons
              name="briefcase-variant"
              size={42}
              color={TEAL}
            />
          </View>

          <View style={styles.headerTextBox}>
            <Text style={[styles.title, { color: theme.text }]}>
              {project.name}
            </Text>

            <Text style={[styles.description, { color: theme.subText }]}>
              {project.description}
            </Text>
          </View>
        </View>

        <View style={styles.statusChip}>
          <MaterialCommunityIcons name="rocket-launch" size={20} color={CYAN} />
          <Text style={styles.statusText}>{project.status}</Text>
        </View>

        <View style={styles.workspaceChip}>
          <MaterialCommunityIcons name="view-grid-outline" size={20} color={BLUE} />
          <Text style={styles.workspaceChipText}>Workspace: {projectWorkspaceName}</Text>
        </View>

        <Text style={[styles.progressText, { color: theme.text }]}>
          Progress {project.progress}%
        </Text>

        <View style={styles.progressTrack}>
          <LinearGradient
            colors={[CYAN, BLUE]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.progressFill, { width: `${project.progress}%` }]}
          />
        </View>
      </LinearGradient>

      <View style={styles.infoRow}>
        <TouchableOpacity activeOpacity={0.9} style={styles.infoTouchable} onPress={openMembersModal}>
          <InfoBox
            icon="account-group"
            label="Members"
            value={projectMembersCount}
            color={BLUE}
            colors={isDarkMode ? theme.blueCard : ["#EFF6FF", "#DBEAFE"]}
            theme={theme}
          />
        </TouchableOpacity>

        <View style={styles.infoTouchable}>
          <InfoBox
            icon="clipboard-list"
            label="Tasks"
            value={projectTasks.length}
            color={TEAL}
            colors={isDarkMode ? theme.tealCard : ["#F0FDFA", "#CCFBF1"]}
            theme={theme}
          />
        </View>
      </View>

      <View style={styles.infoRow}>
        <View style={styles.infoTouchable}>
          <InfoBox
            icon="check-circle"
            label="Done"
            value={doneTasks}
            color={GREEN}
            colors={isDarkMode ? theme.greenCard : ["#F0FDF4", "#DCFCE7"]}
            theme={theme}
          />
        </View>

        <View style={styles.infoTouchable}>
          <InfoBox
            icon="timer-sand"
            label="Pending"
            value={pendingTasks}
            color={ORANGE}
            colors={isDarkMode ? theme.orangeCard : ["#FFF7ED", "#FEF3C7"]}
            theme={theme}
          />
        </View>
      </View>

      <LinearGradient
        colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
        style={[
          styles.deadlineCard,
          {
            borderColor: theme.cardBorder,
          },
        ]}
      >
        <View style={styles.deadlineIcon}>
          <MaterialCommunityIcons
            name="calendar-clock"
            size={28}
            color={TEAL}
          />
        </View>

        <View>
          <Text style={[styles.deadlineLabel, { color: theme.subText }]}>
            Deadline
          </Text>
          <Text style={[styles.deadlineValue, { color: theme.text }]}>
            {project.deadline}
          </Text>
        </View>
      </LinearGradient>

      <Modal
        visible={memberModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMemberModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <LinearGradient
            colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
            style={[styles.memberModalCard, { borderColor: theme.cardBorder }]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Project Members</Text>
                <Text style={[styles.modalSubtitle, { color: canManageProjectMembers ? TEAL : theme.subText }]}>{canManageProjectMembers ? "Có thể remove member và đổi role." : "Danh sách thành viên trong project"}</Text>
              </View>
              <TouchableOpacity onPress={() => setMemberModalVisible(false)}>
                <MaterialCommunityIcons name="close-circle" size={30} color={theme.subText} />
              </TouchableOpacity>
            </View>

            {loadingModalMembers ? (
              <View style={styles.modalLoadingRow}>
                <ActivityIndicator color={TEAL} />
                <Text style={[styles.memberLoadingText, { color: theme.subText }]}>Loading members...</Text>
              </View>
            ) : null}

            {modalMembers.length === 0 ? (
              <View style={styles.emptyMemberBox}>
                <MaterialCommunityIcons name="account-group-outline" size={36} color={theme.subText} />
                <Text style={[styles.emptyText, { color: theme.subText }]}>Chưa có dữ liệu thành viên.</Text>
              </View>
            ) : (
              modalMembers.map((member) => {
                const memberId = getMemberId(member);
                const email = getMemberEmail(member);
                const isMe = sameId(memberId, currentUserId) || (email && currentUser?.email && email.toLowerCase() === String(currentUser.email).toLowerCase());
                return (
                  <View key={String(memberId || email)} style={[styles.memberRow, { borderColor: theme.border }]}>
                    <View style={[styles.memberAvatar, { backgroundColor: `${TEAL}20` }]}>
                      <Text style={styles.memberAvatarText}>{String(getMemberName(member)).slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <View style={styles.memberTextBox}>
                      <Text style={[styles.memberName, { color: theme.text }]}>{getMemberName(member)}</Text>
                      <Text style={[styles.memberEmail, { color: theme.subText }]}>{email || "No email"}</Text>
                      <View style={styles.projectRoleBadge}>
                        <Text style={styles.projectRoleText}>{getMemberRole(member)}</Text>
                      </View>
                    </View>
                    {canManageProjectMembers ? (
                      <View style={styles.projectMemberActions}>
                        <Button
                          mode="outlined"
                          compact
                          icon="account-switch"
                          textColor={BLUE}
                          style={styles.projectMemberButton}
                          disabled={isMe}
                          onPress={() => handleChangeProjectMemberRole(member)}
                        >
                          Role
                        </Button>
                        <Button
                          mode="outlined"
                          compact
                          icon="account-remove"
                          textColor={RED}
                          style={[styles.projectMemberButton, { borderColor: RED }]}
                          disabled={isMe}
                          onPress={() => handleRemoveProjectMember(member)}
                        >
                          Remove
                        </Button>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </LinearGradient>
        </View>
      </Modal>


      <Modal
        visible={workspaceMemberModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setWorkspaceMemberModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <LinearGradient
            colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
            style={[styles.memberModalCard, { borderColor: theme.cardBorder }]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTextBox}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Add from Workspace</Text>
                <Text style={[styles.modalSubtitle, { color: theme.subText }]}>Chọn member của workspace để thêm vào project.</Text>
              </View>
              <TouchableOpacity onPress={() => setWorkspaceMemberModalVisible(false)} disabled={addingWorkspaceMembers}>
                <MaterialCommunityIcons name="close-circle" size={30} color={theme.subText} />
              </TouchableOpacity>
            </View>

            {loadingWorkspaceMembers ? (
              <View style={styles.modalLoadingRow}>
                <ActivityIndicator color={TEAL} />
                <Text style={[styles.memberLoadingText, { color: theme.subText }]}>Loading workspace members...</Text>
              </View>
            ) : null}

            {!loadingWorkspaceMembers && workspaceMemberCandidates.length === 0 ? (
              <View style={styles.emptyMemberBox}>
                <MaterialCommunityIcons name="account-check-outline" size={38} color={theme.subText} />
                <Text style={[styles.emptyText, { color: theme.subText }]}>Tất cả workspace members đã có trong project hoặc chưa có member để thêm.</Text>
              </View>
            ) : (
              <ScrollView style={styles.workspaceCandidateList} showsVerticalScrollIndicator={false}>
                {workspaceMemberCandidates.map((member) => {
                  const key = String(getMemberId(member) || getMemberEmail(member));
                  const selected = selectedWorkspaceMemberIds.includes(key);
                  return (
                    <TouchableOpacity
                      key={key}
                      activeOpacity={0.84}
                      style={[
                        styles.workspaceCandidateRow,
                        { borderColor: selected ? TEAL : theme.border, backgroundColor: selected ? `${TEAL}14` : "transparent" },
                      ]}
                      onPress={() => toggleWorkspaceMemberSelect(member)}
                      disabled={addingWorkspaceMembers}
                    >
                      <View style={[styles.memberAvatar, { backgroundColor: selected ? `${TEAL}22` : `${BLUE}14` }]}>
                        <Text style={styles.memberAvatarText}>{String(getMemberName(member)).slice(0, 1).toUpperCase()}</Text>
                      </View>
                      <View style={styles.memberTextBox}>
                        <Text style={[styles.memberName, { color: theme.text }]}>{getMemberName(member)}</Text>
                        <Text style={[styles.memberEmail, { color: theme.subText }]}>{getMemberEmail(member) || "No email"}</Text>
                        <Text style={[styles.workspaceCandidateRole, { color: theme.subText }]}>Workspace role: {member.workspaceRole || getMemberRole(member)}</Text>
                      </View>
                      <MaterialCommunityIcons
                        name={selected ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"}
                        size={28}
                        color={selected ? TEAL : theme.subText}
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.workspaceMemberModalActions}>
              <Button
                mode="outlined"
                textColor={theme.subText}
                style={styles.workspaceMemberModalButton}
                onPress={() => {
                  setSelectedWorkspaceMemberIds([]);
                  setWorkspaceMemberModalVisible(false);
                }}
                disabled={addingWorkspaceMembers}
              >
                Cancel
              </Button>
              <Button
                mode="contained"
                buttonColor={TEAL}
                textColor="#FFFFFF"
                style={styles.workspaceMemberModalButton}
                loading={addingWorkspaceMembers}
                disabled={addingWorkspaceMembers || selectedWorkspaceMemberIds.length === 0}
                onPress={handleAddWorkspaceMembersToProject}
              >
                Add ({selectedWorkspaceMemberIds.length})
              </Button>
            </View>
          </LinearGradient>
        </View>
      </Modal>

      <Modal visible={editModalVisible} transparent animationType="slide" onRequestClose={() => setEditModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={() => setEditModalVisible(false)} />
          <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.editModalCard, { borderColor: theme.cardBorder }]}> 
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Edit Project</Text>
                <Text style={[styles.modalSubtitle, { color: theme.subText }]}>Sửa tên, mô tả và trạng thái project.</Text>
              </View>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <MaterialCommunityIcons name="close-circle" size={30} color={theme.subText} />
              </TouchableOpacity>
            </View>

            <TextInput label="Project name" value={editName} onChangeText={setEditName} mode="outlined" style={styles.editInput} />
            <TextInput label="Description" value={editDescription} onChangeText={setEditDescription} mode="outlined" multiline style={styles.editInput} />

            <Text style={[styles.editLabel, { color: theme.text }]}>Status</Text>
            <View style={styles.optionWrap}>
              {["Planning", "In Progress", "On Hold", "Cancelled"].map((item) => (
                <TouchableOpacity key={item} style={[styles.optionChip, editStatus === item && styles.optionChipActive]} onPress={() => setEditStatus(item)}>
                  <Text style={[styles.optionText, editStatus === item && styles.optionTextActive]}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Button mode="contained" buttonColor={BLUE} textColor="#FFFFFF" onPress={handleSaveEditProject} style={styles.saveEditButton}>Save changes</Button>
          </LinearGradient>
        </View>
      </Modal>

      <LinearGradient
        colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
        style={[styles.inviteCard, { borderColor: theme.cardBorder }]}
      >
        <Text style={[styles.inviteTitle, { color: theme.text }]}>Add Project Members</Text>
        <Text style={[styles.inviteHelp, { color: theme.subText }]}>
          Chọn thành viên đã có trong workspace "{projectWorkspaceName}" để thêm vào project. Không cần mời bằng email thêm lần nữa.
        </Text>

        <TouchableOpacity
          activeOpacity={0.88}
          style={[styles.workspaceMemberPickerButton, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={canManageProjectMembers ? openWorkspaceMemberPicker : () => Alert.alert("Không có quyền", "Chỉ workspace admin hoặc project manager mới được thêm member vào project.")}
        >
          <View style={styles.workspaceMemberPickerLeft}>
            <MaterialCommunityIcons name="account-multiple-plus-outline" size={24} color={TEAL} />
            <View style={styles.workspaceMemberPickerTextBox}>
              <Text style={[styles.workspaceMemberPickerTitle, { color: theme.text }]}>Select from workspace members</Text>
              <Text style={[styles.workspaceMemberPickerSubtitle, { color: theme.subText }]}>Add one or many members to this project</Text>
            </View>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={28} color={theme.subText} />
        </TouchableOpacity>

        <Text style={[styles.inviteHelp, { color: theme.subText }]}>
          Project currently has {projectMembersCount} member(s).
        </Text>
      </LinearGradient>

      <View style={styles.actionRow}>
        <Button
          mode="contained"
          icon="check-circle-outline"
          buttonColor={GREEN}
          textColor="#FFFFFF"
          style={styles.actionButton}
          contentStyle={styles.buttonContent}
          onPress={handleMarkProjectDone}
        >
          Done
        </Button>

        <Button
          mode="contained"
          icon="pencil"
          buttonColor={BLUE}
          textColor="#FFFFFF"
          style={styles.actionButton}
          contentStyle={styles.buttonContent}
          onPress={handleEditProject}
        >
          Edit
        </Button>

        <Button
          mode="contained"
          icon="delete-outline"
          buttonColor={isDarkMode ? "#450A0A" : "#FEE2E2"}
          textColor={isDarkMode ? "#FCA5A5" : RED}
          style={styles.actionButton}
          contentStyle={styles.buttonContent}
          onPress={handleDeleteProject}
        >
          Delete
        </Button>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Tasks in Project
        </Text>

        <TouchableOpacity onPress={() => navigation.navigate("CreateTask", { projectId: project.id, workspaceId: projectWorkspaceId, projectName: project.name })}>
          <Text style={styles.addText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {projectTasks.length === 0 ? (
        <LinearGradient
          colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
          style={styles.emptyCard}
        >
          <MaterialCommunityIcons
            name="clipboard-text-off-outline"
            size={36}
            color={theme.subText}
          />
          <Text style={[styles.emptyText, { color: theme.subText }]}>
            Chưa có task trong project này.
          </Text>
        </LinearGradient>
      ) : (
        projectTasks.map((task) => (
          <ProjectTaskCard
            key={task.id}
            task={task}
            theme={theme}
            isDarkMode={isDarkMode}
            onPress={() =>
              navigation.navigate("TaskDetail", { taskId: task.id })
            }
          />
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,23,42,0.45)" },
  editModalCard: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, padding: 18, paddingBottom: 30 },
  editInput: { marginBottom: 12 },
  editLabel: { fontSize: 15, fontWeight: "900", marginTop: 4, marginBottom: 8 },
  optionWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  optionChip: { borderRadius: 999, borderWidth: 1, borderColor: "#CBD5E1", paddingHorizontal: 12, paddingVertical: 8 },
  optionChipActive: { backgroundColor: "#0EA5A8", borderColor: "#0EA5A8" },
  optionText: { fontWeight: "900", color: "#64748B" },
  optionTextActive: { color: "#FFFFFF" },
  saveEditButton: { borderRadius: 16, marginTop: 4 },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 18,
    paddingBottom: 34,
  },
  headerCard: {
    borderRadius: 30,
    padding: 22,
    marginBottom: 18,
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  circleOne: {
    position: "absolute",
    right: -42,
    bottom: -42,
    width: 170,
    height: 130,
    borderRadius: 90,
    backgroundColor: "rgba(14,165,168,0.12)",
  },
  circleTwo: {
    position: "absolute",
    left: -45,
    top: -50,
    width: 150,
    height: 120,
    borderRadius: 80,
    backgroundColor: "rgba(37,99,235,0.1)",
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerIcon: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextBox: {
    flex: 1,
    marginLeft: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
  },
  description: {
    marginTop: 6,
    lineHeight: 21,
  },
  statusChip: {
    marginTop: 20,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(14,165,168,0.14)",
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
  },
  statusText: {
    marginLeft: 8,
    color: TEAL,
    fontWeight: "900",
  },
  workspaceChip: {
    marginTop: 10,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(37,99,235,0.12)",
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
  },
  workspaceChipText: {
    marginLeft: 8,
    color: BLUE,
    fontWeight: "900",
  },
  progressText: {
    marginTop: 18,
    fontWeight: "900",
  },
  progressTrack: {
    height: 11,
    borderRadius: 999,
    backgroundColor: "rgba(148,163,184,0.25)",
    marginTop: 10,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  infoTouchable: {
    width: "48%",
  },
  infoBox: {
    width: "100%",
    minHeight: 124,
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  infoValue: {
    fontSize: 26,
    fontWeight: "900",
    marginTop: 6,
  },
  infoLabel: {
    fontWeight: "800",
  },
  deadlineCard: {
    borderRadius: 22,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
  },
  deadlineIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "rgba(14,165,168,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  deadlineLabel: {
    fontWeight: "700",
  },
  deadlineValue: {
    fontSize: 18,
    fontWeight: "900",
    marginTop: 3,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    justifyContent: "flex-end",
    padding: 18,
  },
  memberModalCard: {
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    maxHeight: "78%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  modalHeaderTextBox: {
    flex: 1,
    paddingRight: 12,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "900",
  },
  modalSubtitle: {
    marginTop: 3,
    fontWeight: "700",
  },
  modalLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  emptyMemberBox: {
    alignItems: "center",
    paddingVertical: 22,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  memberAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarText: {
    color: TEAL,
    fontWeight: "900",
    fontSize: 18,
  },
  memberTextBox: {
    flex: 1,
    marginLeft: 12,
  },
  memberName: {
    fontSize: 16,
    fontWeight: "900",
  },
  memberEmail: {
    marginTop: 3,
  },

  projectRoleBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(37,99,235,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 6,
  },
  projectRoleText: {
    color: BLUE,
    fontWeight: "900",
    fontSize: 12,
  },
  projectMemberActions: {
    alignItems: "flex-end",
    gap: 7,
    marginLeft: 8,
  },
  projectMemberButton: {
    borderRadius: 12,
    minWidth: 92,
  },
  workspaceCandidateList: {
    maxHeight: 360,
    marginBottom: 10,
  },
  workspaceCandidateRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
  },
  workspaceCandidateRole: {
    marginTop: 4,
    fontWeight: "700",
    fontSize: 12,
  },
  workspaceMemberModalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  workspaceMemberModalButton: {
    flex: 1,
    borderRadius: 14,
  },
  workspaceMemberPickerButton: {
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  workspaceMemberPickerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  workspaceMemberPickerTextBox: {
    flex: 1,
    marginLeft: 12,
  },
  workspaceMemberPickerTitle: {
    fontWeight: "900",
    fontSize: 16,
  },
  workspaceMemberPickerSubtitle: {
    marginTop: 3,
    fontWeight: "700",
    fontSize: 12,
  },
  inviteCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
  },
  inviteTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "900",
    marginBottom: 6,
  },
  inviteHelp: {
    marginBottom: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  inviteInput: {
    marginBottom: 10,
  },
  inviteButton: {
    borderRadius: 14,
    marginBottom: 12,
  },
  memberLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  memberLoadingText: {
    marginLeft: 8,
    fontWeight: "700",
  },
  memberSuggestionBox: {
    borderWidth: 1,
    borderRadius: 14,
    marginTop: -2,
    marginBottom: 12,
    overflow: "hidden",
  },
  memberSuggestionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  memberSuggestionTextBox: {
    flex: 1,
    marginLeft: 10,
  },
  memberSuggestionName: {
    fontWeight: "900",
  },
  memberSuggestionEmail: {
    marginTop: 2,
    fontSize: 12,
  },
  actionRow: {
    flexDirection: "row",
    marginBottom: 20,
    gap: 10,
  },
  actionButton: {
    flex: 1,
    borderRadius: 16,
  },
  buttonContent: {
    paddingVertical: 6,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "900",
  },
  addText: {
    color: BLUE,
    fontWeight: "900",
    fontSize: 16,
  },
  taskCard: {
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.11,
    shadowRadius: 12,
    elevation: 3,
  },
  taskAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 7,
    height: "100%",
  },
  taskIconBox: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
  },
  taskContent: {
    flex: 1,
    marginLeft: 14,
  },
  taskTitle: {
    fontSize: 17,
    fontWeight: "900",
  },
  taskSubtitle: {
    marginTop: 4,
  },
  chipRow: {
    flexDirection: "row",
    marginTop: 9,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginRight: 8,
  },
  smallChipText: {
    fontSize: 12,
    fontWeight: "900",
  },
  emptyCard: {
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
  },
  emptyText: {
    marginTop: 8,
    fontWeight: "700",
  },
});
