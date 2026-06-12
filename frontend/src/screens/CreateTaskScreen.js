import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { ScrollView, StyleSheet, View, Alert, Pressable, Platform, TouchableOpacity } from "react-native";
import { Text, TextInput, Button, SegmentedButtons, ActivityIndicator } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import AppPickerModal from "../components/AppPickerModal";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { createTaskThunk, fetchTasks, fetchProjects, fetchWorkspaces, selectProjects, selectProjectsLoading, selectCurrentUser, selectSelectedWorkspaceId, selectWorkspaces, selectWorkspacesLoading, setSelectedWorkspace } from "../redux-thunk";
import { apiRequest } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";
const ORANGE = "#F97316";
const RED = "#EF4444";

function formatDate(date) {
  if (!date) return "";
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function toIsoDate(date) {
  if (!date) return null;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
  ).toISOString();
}

const normalizeSearchText = (value = "") =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();


function getProjectName(project) {
  const name = project?.name || project?.title || project?.projectName || "Untitled Project";
  const workspaceName = project?.workspaceName || project?.workspace?.name || "";
  return workspaceName ? `${name} (${workspaceName})` : name;
}

function getProjectId(project) {
  return project?.id || project?.projectId || project?._id;
}

function getProjectDeadlineDate(project = {}) {
  const raw = project.dueDate || project.deadline || project.endDate;
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}



function getWorkspaceName(workspace = {}) {
  return workspace.name || workspace.title || workspace.workspaceName || "Untitled Workspace";
}

function getWorkspaceId(workspace = {}) {
  return workspace.id || workspace._id || workspace.workspaceId;
}


function DropdownField({
  label,
  value,
  placeholder,
  icon,
  rightIcon = "chevron-down",
  loading = false,
  disabled = false,
  theme,
  activeColor,
  onPress,
}) {
  const hasValue = Boolean(value);

  return (
    <TouchableOpacity
      activeOpacity={0.78}
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.dropdownField,
        {
          backgroundColor: theme.surface,
          borderColor: disabled ? theme.border : theme.border,
          opacity: disabled ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.dropdownLeftIconBox}>
        <MaterialCommunityIcons name={icon} size={26} color={hasValue ? activeColor : theme.subText} />
      </View>

      <View style={styles.dropdownTextBox}>
        {label ? (
          <Text style={[styles.dropdownLabel, { color: activeColor }]}>{label}</Text>
        ) : null}
        <Text
          numberOfLines={1}
          style={[
            styles.dropdownValue,
            { color: hasValue ? theme.text : theme.subText },
          ]}
        >
          {hasValue ? value : placeholder}
        </Text>
      </View>

      <View style={styles.dropdownRightIconBox}>
        {loading ? (
          <ActivityIndicator size={18} color={activeColor} />
        ) : (
          <MaterialCommunityIcons name={rightIcon} size={26} color={theme.subText} />
        )}
      </View>
    </TouchableOpacity>
  );
}

function WorkspacePicker({ workspaces, selectedWorkspaceId, onSelect, loading, theme, activeColor }) {
  const [visible, setVisible] = React.useState(false);
  const selectedWorkspace = workspaces.find((item) => String(getWorkspaceId(item)) === String(selectedWorkspaceId));
  const selectedName = selectedWorkspace ? getWorkspaceName(selectedWorkspace) : "";

  return (
    <View style={styles.workspacePickerWrap}>
      <DropdownField
        label="Workspace admin *"
        value={selectedName}
        placeholder={loading ? "Đang tải workspace..." : "Chọn workspace trước"}
        icon="view-grid-outline"
        loading={loading}
        disabled={loading}
        theme={theme}
        activeColor={activeColor}
        onPress={() => setVisible(true)}
      />
      <AppPickerModal
        visible={visible}
        title="Chọn workspace"
        theme={theme}
        items={workspaces}
        selectedValue={selectedWorkspaceId}
        getLabel={getWorkspaceName}
        getValue={getWorkspaceId}
        icon="view-grid-outline"
        emptyText={loading ? "Đang tải workspace..." : "Bạn chưa là admin workspace nào"}
        onDismiss={() => setVisible(false)}
        onSelect={(item, id) => {
          onSelect(id);
          setVisible(false);
        }}
      />
    </View>
  );
}

function ProjectPicker({ projects, selectedProjectId, onSelect, loading, theme, activeColor }) {
  const [visible, setVisible] = React.useState(false);
  const selectedProject = projects.find((item) => String(getProjectId(item)) === String(selectedProjectId));
  const selectedName = selectedProject ? getProjectName(selectedProject) : "";

  return (
    <View style={styles.projectPickerWrap}>
      <DropdownField
        label="Project *"
        value={selectedName}
        placeholder={loading ? "Đang tải project..." : "Chọn project trong workspace đã chọn"}
        icon="folder-outline"
        loading={loading}
        disabled={loading}
        theme={theme}
        activeColor={activeColor}
        onPress={() => setVisible(true)}
      />
      <AppPickerModal
        visible={visible}
        title="Chọn project"
        theme={theme}
        items={projects}
        selectedValue={selectedProjectId}
        getLabel={getProjectName}
        getValue={getProjectId}
        icon="folder-outline"
        emptyText={loading ? "Đang tải project..." : "Chưa có project nào"}
        onDismiss={() => setVisible(false)}
        onSelect={(item, id) => {
          onSelect(id);
          setVisible(false);
        }}
      />
    </View>
  );
}

function CalendarPicker({ value, onChange, theme, activeColor, placeholder = "Chọn deadline", maximumDate = null }) {
  const [showPicker, setShowPicker] = React.useState(false);

  const handleChange = (event, selectedDate) => {
    if (Platform.OS !== "ios") setShowPicker(false);
    if (event?.type === "dismissed") return;
    if (selectedDate) onChange(selectedDate);
  };

  return (
    <View style={styles.calendarWrap}>
      <DropdownField
        label="Deadline"
        value={formatDate(value)}
        placeholder={placeholder}
        icon="calendar-month-outline"
        theme={theme}
        activeColor={activeColor}
        onPress={() => setShowPicker(true)}
      />

      {showPicker && (
        <DateTimePicker
          value={value || new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "calendar"}
          minimumDate={new Date()}
          maximumDate={maximumDate || new Date(2100, 11, 31)}
          onChange={handleChange}
        />
      )}

      {value && (
        <Button
          mode="text"
          compact
          icon="close-circle-outline"
          textColor={activeColor}
          onPress={() => onChange(null)}
          style={styles.clearDateButton}
        >
          Xóa deadline
        </Button>
      )}
    </View>
  );
}

export default function CreateTaskScreen({ route, navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const projects = useSelector(selectProjects);
  const projectsLoading = useSelector(selectProjectsLoading);
  const currentUser = useSelector(selectCurrentUser);
  const selectedWorkspaceId = useSelector(selectSelectedWorkspaceId);
  const workspaces = useSelector(selectWorkspaces);
  const workspacesLoading = useSelector(selectWorkspacesLoading);


  const [title, setTitle] = React.useState("");
  const initialProjectId = route?.params?.projectId || "";
  const initialWorkspaceId = route?.params?.workspaceId || selectedWorkspaceId || "";
  const [selectedWorkspaceForTask, setSelectedWorkspaceForTask] = React.useState(initialWorkspaceId);
  const [selectedProjectId, setSelectedProjectId] = React.useState(initialProjectId);
  const filteredProjects = selectedWorkspaceForTask
    ? projects.filter((project) => String(project.workspaceId || project.workspace?.id || project.workspace?._id || "") === String(selectedWorkspaceForTask))
    : [];
  const [assigneeName, setAssigneeName] = React.useState("");
  const [selectedAssigneeId, setSelectedAssigneeId] = React.useState(null);
  const [workspaceMembers, setWorkspaceMembers] = React.useState([]);
  const [projectAssignees, setProjectAssignees] = React.useState([]);
  const [loadingMembers, setLoadingMembers] = React.useState(false);
  const [deadlineDate, setDeadlineDate] = React.useState(null);
  const [description, setDescription] = React.useState("");
  const [priority, setPriority] = React.useState("Medium");
  const [status, setStatus] = React.useState("Todo");
  const [assigneePickerVisible, setAssigneePickerVisible] = React.useState(false);

  React.useEffect(() => {
    dispatch(fetchWorkspaces());
    dispatch(fetchProjects());
  }, [dispatch]);

  React.useEffect(() => {
    if (selectedWorkspaceForTask) dispatch(setSelectedWorkspace(selectedWorkspaceForTask));
  }, [dispatch, selectedWorkspaceForTask]);

  React.useEffect(() => {
    if (selectedWorkspaceForTask) dispatch(fetchProjects());
  }, [dispatch, selectedWorkspaceForTask]);

  React.useEffect(() => {
    const canCreateHere = workspaces.some((item) => String(getWorkspaceId(item)) === String(selectedWorkspaceForTask));
    if ((!selectedWorkspaceForTask || !canCreateHere) && workspaces.length) {
      const nextWorkspaceId = getWorkspaceId(workspaces[0]);
      setSelectedWorkspaceForTask(nextWorkspaceId);
      dispatch(setSelectedWorkspace(nextWorkspaceId));
      setSelectedProjectId("");
    }
  }, [dispatch, selectedWorkspaceForTask, workspaces]);

  const normalizeMemberFromApi = React.useCallback((member = {}) => {
    const rawUser = member.userId && typeof member.userId === "object"
      ? member.userId
      : member.user || member.account || member.profile || member.member || member;
    const id =
      rawUser.id ||
      rawUser._id ||
      rawUser.userId ||
      (member.userId && typeof member.userId !== "object" ? member.userId : null) ||
      member.memberId ||
      member.id ||
      member._id;
    const email = String(rawUser.email || member.email || member.mail || "").trim();
    const name =
      rawUser.fullName ||
      rawUser.name ||
      rawUser.displayName ||
      rawUser.username ||
      member.fullName ||
      member.name ||
      member.displayName ||
      member.username ||
      email ||
      "Unknown user";

    return {
      ...member,
      ...rawUser,
      id,
      _id: rawUser._id || member._id || id,
      userId: rawUser.userId || member.userId || id,
      fullName: name,
      name,
      email,
      role: member.role || member.memberRole || member.projectRole || rawUser.role || "member",
    };
  }, []);

  const loadWorkspaceMembers = React.useCallback(async () => {
    if (!selectedWorkspaceForTask) {
      setWorkspaceMembers([]);
      return;
    }

    try {
      setLoadingMembers(true);
      const data = await apiRequest(`/api/iam/workspaces/${encodeURIComponent(selectedWorkspaceForTask)}/members`);
      const list = Array.isArray(data) ? data : data?.members || data?.items || data?.users || data?.data || [];

      if (!Array.isArray(list) || !list.length) {
        setWorkspaceMembers([]);
        return;
      }

      const normalized = list.map(normalizeMemberFromApi).filter((member) => member.id || member.email);
      setWorkspaceMembers(normalized);
    } catch (error) {
      console.log("Load workspace members error:", error);
      setWorkspaceMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  }, [selectedWorkspaceForTask, normalizeMemberFromApi]);

  React.useEffect(() => {
    loadWorkspaceMembers();
  }, [loadWorkspaceMembers]);

  const loadProjectAssignees = React.useCallback(async () => {
    if (!selectedProjectId) {
      setProjectAssignees([]);
      return;
    }

    try {
      setLoadingMembers(true);
      const projectData = await apiRequest(`/api/core/projects/${selectedProjectId}`, {
        headers: selectedWorkspaceForTask ? { "x-workspace-id": selectedWorkspaceForTask } : undefined,
      });
      const project = projectData?.project || projectData || {};
      const memberDetails = Array.isArray(project.memberDetails) ? project.memberDetails : [];
      const memberIds = Array.isArray(project.members)
        ? project.members
            .map((member) => {
              if (!member) return null;
              if (typeof member === "object") return member.id || member._id || member.userId || member.memberId;
              return member;
            })
            .filter(Boolean)
            .map(String)
        : Array.isArray(project.memberIds)
          ? project.memberIds.map(String)
          : [];
      const objectMembers = Array.isArray(project.members)
        ? project.members.filter((member) => member && typeof member === "object")
        : [];

      const memberMap = {};

      const putMember = (member = {}) => {
        const user = member.userId && typeof member.userId === "object" ? member.userId : {};
        const id = member.id || user._id || user.id || (typeof member.userId === "string" ? member.userId : null) || member._id || member.memberId;
        if (!id) return;
        const existing = memberMap[String(id)] || {};
        const label = member.fullName || member.name || user.fullName || user.name || member.email || user.email || existing.fullName || existing.name || existing.email || 'Unknown user';
        memberMap[String(id)] = {
          ...existing,
          ...member,
          id,
          _id: user._id || member._id || existing._id || id,
          userId: id,
          fullName: label,
          name: member.name || member.fullName || user.name || user.fullName || existing.name || existing.fullName || label,
          email: member.email || user.email || existing.email || '',
        };
      };

      // Luôn đưa toàn bộ project.members vào danh sách trước.
      // Nếu IAM fetch lỗi thì vẫn còn userId/email từ invitation để chọn được người đã Accept.
      memberIds.forEach((id) => putMember({ id, fullName: 'Unknown user' }));
      objectMembers.forEach((member) => putMember(member));
      memberDetails.forEach((member) => putMember(member));

      const acceptedInvites = Array.isArray(project.memberInvitations)
        ? project.memberInvitations
        : Array.isArray(project.invitations)
          ? project.invitations
          : [];

      acceptedInvites
        .filter((invite) => invite.status === 'accepted' && (invite.userId || invite.memberId))
        .forEach((invite) => {
          const id = invite.userId || invite.memberId;
          putMember({
            id,
            userId: id,
            email: invite.email || '',
            fullName: invite.email || 'Unknown user',
          });
        });

      await Promise.all(
        Object.keys(memberMap).map(async (id) => {
          const existing = memberMap[String(id)];
          const hasGoodName =
            existing?.fullName &&
            existing.fullName !== 'Unknown user' &&
            !String(existing.fullName).includes('@') &&
            !/^[a-f0-9]{24}$/i.test(String(existing.fullName));

          if (hasGoodName && existing.email) return;

          try {
            const userData = await apiRequest(`/api/iam/users/${id}`);
            const user = userData?.user || userData || {};
            putMember({
              ...existing,
              ...user,
              id: user.id || user._id || id,
              fullName: user.fullName || user.name || user.email || existing?.email || existing?.fullName || 'Unknown user',
              email: user.email || existing?.email || '',
            });
          } catch (error) {
            putMember(existing);
          }
        }),
      );

      setProjectAssignees(
        Object.values(memberMap).filter((member) => {
          if (!member?.id) return false;
          const label = member.fullName || member.name || member.email;
          return label && label !== 'Unknown user';
        }),
      );
    } catch (error) {
      console.log('Load project assignees error:', error);
      setProjectAssignees([]);
    } finally {
      setLoadingMembers(false);
    }
  }, [selectedProjectId]);

  React.useEffect(() => {
    loadProjectAssignees();
  }, [loadProjectAssignees]);

  const selectedProject = projects.find((item) => String(getProjectId(item)) === String(selectedProjectId));

  const getMemberId = (member = {}) => {
    if (member.userId && typeof member.userId === "object") {
      return member.userId._id || member.userId.id || member.userId.userId;
    }
    return member.id || member._id || member.userId || member.memberId;
  };

  const getMemberEmail = (member = {}) => String(member.email || member.mail || "").trim();

  const isEmailText = (value = "") => String(value).includes("@");

  const getMemberNameOnly = (member = {}) => {
    const candidate = member.fullName || member.name || member.displayName || "";
    return candidate && !isEmailText(candidate) ? String(candidate).trim() : "";
  };

  const getMemberLabel = (member = {}) =>
    getMemberNameOnly(member) || getMemberEmail(member) || member.fullName || member.name || member.displayName || "";

  const getMemberSubtitle = (member = {}) => getMemberEmail(member) || "No email";

  const formatAssigneeInput = (member = {}) => {
    const name = getMemberNameOnly(member);
    const email = getMemberEmail(member);
    if (name && email) return `${name} - ${email}`;
    return name || email || "";
  };

  const addAssigneeCandidate = (map, member = {}) => {
    const id = getMemberId(member);
    const email = getMemberEmail(member);
    if (!id && !email) return;

    const keyByEmail = email
      ? Object.keys(map).find((key) => String(map[key]?.email || "").toLowerCase() === email.toLowerCase())
      : null;
    const key = String(keyByEmail || id || email);
    const current = map[key] || {};
    const currentUserId = currentUser?.id || currentUser?._id || currentUser?.userId;
    const isCurrentUser = currentUserId && id && String(currentUserId) === String(id);
    const patchedMember = isCurrentUser
      ? { ...member, fullName: member.fullName || currentUser.fullName || currentUser.name, name: member.name || currentUser.name || currentUser.fullName, email: member.email || currentUser.email }
      : member;
    const name = getMemberNameOnly(patchedMember) || getMemberNameOnly(current);
    const patchedEmail = getMemberEmail(patchedMember) || email;
    const label = name || patchedEmail || getMemberEmail(current) || "Unknown user";

    map[key] = {
      ...current,
      ...patchedMember,
      id: id || getMemberId(current) || key,
      _id: member._id || current._id || id || key,
      fullName: label,
      name: name || current.name || label,
      email: patchedEmail || current.email || "",
    };
  };

  const buildAssigneeListFromProject = React.useCallback(async (project = {}) => {
    const memberMap = {};

    const rawMembers = Array.isArray(project.members) ? project.members : [];
    const rawMemberIds = rawMembers.length
      ? rawMembers
          .map((member) => {
            if (!member) return null;
            if (typeof member === "object") return member.id || member._id || member.userId || member.memberId;
            return member;
          })
          .filter(Boolean)
      : Array.isArray(project.memberIds)
        ? project.memberIds
        : [];

    rawMemberIds.filter(Boolean).forEach((id) => {
      addAssigneeCandidate(memberMap, { id: String(id), fullName: "Unknown user" });
    });
    rawMembers
      .filter((member) => member && typeof member === "object")
      .forEach((member) => addAssigneeCandidate(memberMap, member));

    if (Array.isArray(project.memberDetails)) {
      project.memberDetails.forEach((member) => addAssigneeCandidate(memberMap, member));
    }

    if (Array.isArray(project.memberInvitations)) {
      project.memberInvitations
        .filter((invite) => invite.status === "accepted" && invite.userId)
        .forEach((invite) => {
          addAssigneeCandidate(memberMap, {
            id: String(invite.userId),
            userId: String(invite.userId),
            email: invite.email || "",
            fullName: invite.email || "Unknown user",
          });
        });
    }

    if (Array.isArray(project.invitations)) {
      project.invitations
        .filter((invite) => invite.status === "accepted" && (invite.userId || invite.memberId))
        .forEach((invite) => {
          const id = invite.userId || invite.memberId;
          addAssigneeCandidate(memberMap, {
            id: String(id),
            userId: String(id),
            email: invite.email || "",
            fullName: invite.email || "Unknown user",
          });
        });
    }

    await Promise.all(
      Object.keys(memberMap).map(async (id) => {
        const existing = memberMap[id];
        const hasGoodName =
          existing?.fullName &&
          existing.fullName !== "Unknown user" &&
          !String(existing.fullName).includes("@") &&
          !/^[a-f0-9]{24}$/i.test(String(existing.fullName));

        if (hasGoodName && existing.email) return;

        try {
          const userData = await apiRequest(`/api/iam/users/${id}`);
          const user = userData?.user || userData || {};
          addAssigneeCandidate(memberMap, {
            ...existing,
            ...user,
            id: user.id || user._id || id,
            fullName: user.fullName || user.name || user.email || existing.fullName,
            email: user.email || existing.email || "",
          });
        } catch (error) {
          addAssigneeCandidate(memberMap, existing);
        }
      }),
    );

    return Object.values(memberMap).filter((member) => {
      const id = getMemberId(member);
      const label = getMemberLabel(member);
      return id && label && label !== "Unknown user";
    });
  }, []);

  const availableAssigneeMap = {};
  // Chỉ cho chọn member đã nằm trong project. Workspace member chưa được add vào project
  // sẽ không xuất hiện ở đây để tránh giao task sai phạm vi.
  [...projectAssignees, ...(selectedProject?.memberDetails || [])].forEach((member) => {
    addAssigneeCandidate(availableAssigneeMap, member);
  });

  let availableAssignees = Object.values(availableAssigneeMap).filter((member) => {
    const label = getMemberLabel(member);
    return getMemberId(member) && label && label !== "Unknown user";
  });

  // Nếu API project chỉ trả current user hoặc chỉ trả id nên không map được tên,
  // fallback sang toàn bộ member của workspace để người tạo task vẫn chọn được member thật.
  const selectedAssignee = selectedAssigneeId
    ? availableAssignees.find((member) => String(getMemberId(member)) === String(selectedAssigneeId))
    : null;

  const assigneeKeyword = normalizeSearchText(assigneeName);
  const assigneeSuggestions = availableAssignees
    .filter((member) => {
      if (!assigneeKeyword) return false;
      const name = normalizeSearchText(getMemberNameOnly(member));
      const email = normalizeSearchText(getMemberEmail(member));
      return name.includes(assigneeKeyword) || email.includes(assigneeKeyword);
    })
    .slice(0, 8);

  const findAssigneeByName = () => {
    if (selectedAssigneeId) {
      return availableAssignees.find((member) => String(getMemberId(member)) === String(selectedAssigneeId));
    }

    const keyword = normalizeSearchText(assigneeName);
    return availableAssignees.find((member) =>
      normalizeSearchText(getMemberNameOnly(member)) === keyword ||
      normalizeSearchText(getMemberEmail(member)) === keyword ||
      normalizeSearchText(formatAssigneeInput(member)) === keyword
    );
  };

  const handleSelectWorkspace = (workspaceId) => {
    setSelectedWorkspaceForTask(workspaceId);
    dispatch(setSelectedWorkspace(workspaceId));
    setSelectedProjectId("");
    setAssigneeName("");
    setSelectedAssigneeId(null);
    setProjectAssignees([]);
  };

  const handleSelectProject = (projectId) => {
    setSelectedProjectId(projectId);
    setAssigneeName("");
    setSelectedAssigneeId(null);
  };

  const handleCreate = async () => {
    const canCreateHere = workspaces.some((item) => String(getWorkspaceId(item)) === String(selectedWorkspaceForTask));
    if (!selectedWorkspaceForTask || !canCreateHere) {
      Alert.alert("Không có quyền", "Bạn phải chọn một workspace hợp lệ để tạo task.");
      return;
    }

    if (!title.trim() || !selectedProjectId) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập title và chọn project hiện có.",
      );
      return;
    }

    if (!deadlineDate) {
      Alert.alert("Thiếu deadline", "Vui lòng chọn deadline cho task.");
      return;
    }

    const projectDeadline = getProjectDeadlineDate(selectedProject);
    if (!projectDeadline) {
      Alert.alert("Project thiếu deadline", "Project này chưa có deadline nên chưa thể tạo task. Hãy cập nhật deadline project trước.");
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDeadline = new Date(deadlineDate);
    selectedDeadline.setHours(0, 0, 0, 0);
    const maxProjectDeadline = new Date(projectDeadline);
    maxProjectDeadline.setHours(0, 0, 0, 0);

    if (selectedDeadline < today) {
      Alert.alert("Ngày không hợp lệ", "Deadline task không được nhỏ hơn hôm nay.");
      return;
    }

    if (selectedDeadline > maxProjectDeadline) {
      Alert.alert(
        "Deadline vượt quá project",
        `Deadline task phải nhỏ hơn hoặc bằng deadline của project (${formatDate(maxProjectDeadline)}).`,
      );
      return;
    }

    const projectId = selectedProjectId;

    const payload = {
      title: title.trim(),
      description: description.trim(),
      projectId,
      workspaceId: selectedWorkspaceForTask,
      priority: priority.toLowerCase(),
      status: status.toLowerCase().replace(' ', '_'),
      estimatedMinutes: 0,
      tags: [],
    };

    if (assigneeName.trim()) {
      const assignee = findAssigneeByName();
      if (!assignee?.id) {
        Alert.alert(
          "Không tìm thấy người được giao",
          "Hãy nhập đúng họ tên thành viên trong project hoặc bấm chọn một gợi ý trong danh sách.",
        );
        return;
      }
      payload.assigneeId = assignee.id;
      payload.assigneeName = getMemberNameOnly(assignee) || getMemberEmail(assignee) || assigneeName.trim();
      payload.assigneeEmail = getMemberEmail(assignee);
    }

    const dueDate = toIsoDate(deadlineDate);
    if (dueDate) payload.dueDate = dueDate;

    try {
      await dispatch(createTaskThunk(payload)).unwrap();
      await dispatch(fetchTasks(projectId));
      Alert.alert("Thành công", "Task đã được lưu vào MongoDB.", [
        {
          text: "OK",
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.log("Create task error:", error);
      Alert.alert("Không tạo được task", error.message || "API tạo task thất bại");
    }
  };

  const priorityColor =
    priority === "High" ? RED : priority === "Medium" ? "#F59E0B" : GREEN;

  const statusColor =
    status === "Done" ? GREEN : status === "In Progress" ? TEAL : ORANGE;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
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
          <Text style={[styles.title, { color: theme.text }]}>Create Task</Text>

          <Text style={[styles.subtitle, { color: theme.subText }]}>
            Chọn workspace rồi chọn project trong workspace đó
          </Text>
        </View>

        <View style={[styles.headerIcon, { backgroundColor: theme.softWhite }]}>
          <MaterialCommunityIcons
            name="clipboard-plus"
            size={42}
            color={TEAL}
          />
        </View>
      </LinearGradient>

      <LinearGradient
        colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
        style={[
          styles.formCard,
          {
            borderColor: theme.cardBorder,
            shadowColor: theme.shadow,
          },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Task Information
        </Text>

        <TextInput
          label="Task title *"
          value={title}
          onChangeText={setTitle}
          mode="outlined"
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={TEAL}
          left={<TextInput.Icon icon="clipboard-text-outline" />}
        />

        <WorkspacePicker
          workspaces={workspaces}
          selectedWorkspaceId={selectedWorkspaceForTask}
          onSelect={handleSelectWorkspace}
          loading={workspacesLoading}
          theme={theme}
          activeColor={TEAL}
        />

        <ProjectPicker
          projects={filteredProjects}
          selectedProjectId={selectedProjectId}
          onSelect={handleSelectProject}
          loading={projectsLoading}
          theme={theme}
          activeColor={BLUE}
        />

        {selectedProject ? (
          <View style={[styles.selectedProjectBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <MaterialCommunityIcons name="folder-check-outline" size={22} color={BLUE} />
            <View style={styles.selectedProjectTextBox}>
              <Text style={[styles.selectedProjectLabel, { color: theme.subText }]}>Selected project for this task</Text>
              <Text style={[styles.selectedProjectName, { color: theme.text }]}>{getProjectName(selectedProject)}</Text>
            </View>
          </View>
        ) : null}

        <TextInput
          label="Assignee name or email"
          value={assigneeName}
          onChangeText={(text) => {
            setAssigneeName(text);
            setSelectedAssigneeId(null);
          }}
          mode="outlined"
          autoCapitalize="words"
          placeholder={selectedProject ? "Nhập tên/email hoặc chọn thành viên" : "Chọn project trước"}
          disabled={!selectedWorkspaceForTask || !selectedProject}
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={TEAL}
          left={<TextInput.Icon icon="account-outline" />}
        />

        <TouchableOpacity
          activeOpacity={0.78}
          disabled={!selectedProject || loadingMembers}
          onPress={() => setAssigneePickerVisible(true)}
          style={[
            styles.assigneePickerButton,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: !selectedProject || loadingMembers ? 0.65 : 1,
            },
          ]}
        >
          <MaterialCommunityIcons name="account-multiple-check-outline" size={24} color={TEAL} />
          <View style={styles.assigneePickerTextBox}>
            <Text style={[styles.assigneePickerLabel, { color: theme.text }]}>
              {selectedAssignee ? getMemberLabel(selectedAssignee) : "Chọn thành viên trong project"}
            </Text>
            <Text style={[styles.assigneePickerSubtitle, { color: theme.subText }]}>
              {selectedAssignee ? getMemberSubtitle(selectedAssignee) : "Có thể bỏ trống và phân công sau"}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-down" size={26} color={theme.subText} />
        </TouchableOpacity>

        <AppPickerModal
          visible={assigneePickerVisible}
          title="Chọn người thực hiện"
          theme={theme}
          items={availableAssignees}
          selectedValue={selectedAssigneeId}
          getLabel={(member) => getMemberLabel(member)}
          getSubtitle={(member) => getMemberSubtitle(member)}
          getValue={(member) => getMemberId(member)}
          icon="account-outline"
          emptyText={
            loadingMembers
              ? "Đang tải thành viên..."
              : "Project chưa có member để giao task. Hãy thêm workspace member vào project trước."
          }
          onDismiss={() => setAssigneePickerVisible(false)}
          onSelect={(member, id) => {
            setAssigneeName(formatAssigneeInput(member));
            setSelectedAssigneeId(id);
            setAssigneePickerVisible(false);
          }}
        />

        {loadingMembers ? (
          <View style={styles.memberLoadingRow}>
            <ActivityIndicator size="small" color={TEAL} />
            <Text style={[styles.memberLoadingText, { color: theme.subText }]}>Loading members...</Text>
          </View>
        ) : null}

        {assigneeSuggestions.length > 0 ? (
          <View style={[styles.memberSuggestionBox, { borderColor: theme.border }]}>
            {assigneeSuggestions.map((member) => (
              <TouchableOpacity
                key={member.id}
                style={styles.memberSuggestionItem}
                onPress={() => {
                  setAssigneeName(formatAssigneeInput(member));
                  setSelectedAssigneeId(getMemberId(member));
                }}
              >
                <MaterialCommunityIcons name="account-circle-outline" size={22} color={TEAL} />
                <View style={styles.memberSuggestionTextBox}>
                  <Text style={[styles.memberSuggestionName, { color: theme.text }]}>{getMemberNameOnly(member) || getMemberLabel(member)}</Text>
                  <Text style={[styles.memberSuggestionEmail, { color: theme.subText }]}>{getMemberSubtitle(member)}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        <Text style={[styles.label, { color: theme.text }]}>Deadline</Text>
        <CalendarPicker
          value={deadlineDate}
          onChange={setDeadlineDate}
          theme={theme}
          activeColor={TEAL}
          placeholder={selectedProject ? `Chọn trước hoặc bằng ${formatDate(getProjectDeadlineDate(selectedProject))}` : "Bấm để chọn ngày/tháng/năm"}
          maximumDate={getProjectDeadlineDate(selectedProject)}
        />

        <TextInput
          label="Description"
          value={description}
          onChangeText={setDescription}
          mode="outlined"
          multiline
          numberOfLines={4}
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={TEAL}
          left={<TextInput.Icon icon="text-box-outline" />}
        />

        <Text style={[styles.label, { color: theme.text }]}>Priority</Text>

        <SegmentedButtons
          value={priority}
          onValueChange={setPriority}
          buttons={[
            { value: "Low", label: "Low" },
            { value: "Medium", label: "Medium" },
            { value: "High", label: "High" },
          ]}
          style={styles.segment}
        />

        <Text style={[styles.label, { color: theme.text }]}>Status</Text>

        <SegmentedButtons
          value={status}
          onValueChange={setStatus}
          buttons={[
            { value: "Todo", label: "Todo" },
            { value: "In Progress", label: "Doing" },
          ]}
          style={styles.segment}
        />

        <LinearGradient
          colors={isDarkMode ? theme.tealCard : ["#F0FDFA", "#ECFEFF"]}
          style={styles.previewBox}
        >
          <View
            style={[
              styles.previewIcon,
              { backgroundColor: `${statusColor}18` },
            ]}
          >
            <MaterialCommunityIcons
              name="clipboard-check-outline"
              size={30}
              color={statusColor}
            />
          </View>

          <View style={styles.previewTextBox}>
            <Text style={[styles.previewTitle, { color: theme.text }]}>
              {title.trim() || "Task Preview"}
            </Text>

            <Text style={[styles.previewSubtitle, { color: theme.subText }]}>
              {selectedProject ? getProjectName(selectedProject) : "Project name"} •{" "}
              {assigneeName.trim() || "Unassigned"}
            </Text>

            <View style={styles.previewChipRow}>
              <View
                style={[
                  styles.previewChip,
                  { backgroundColor: `${statusColor}18` },
                ]}
              >
                <Text style={[styles.previewChipText, { color: statusColor }]}>
                  {status}
                </Text>
              </View>

              <View
                style={[
                  styles.previewChip,
                  { backgroundColor: `${priorityColor}18` },
                ]}
              >
                <Text
                  style={[styles.previewChipText, { color: priorityColor }]}
                >
                  {priority}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        <Button
          mode="contained"
          icon="plus"
          buttonColor={BLUE}
          textColor="#FFFFFF"
          onPress={handleCreate}
          style={styles.createButton}
          contentStyle={styles.buttonContent}
        >
          Create Task
        </Button>

        <Button
          mode="text"
          textColor={TEAL}
          onPress={() => navigation.goBack()}
          style={styles.cancelButton}
        >
          Cancel
        </Button>
      </LinearGradient>
    </ScrollView>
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
    backgroundColor: "rgba(37,99,235,0.10)",
  },
  title: {
    fontSize: 32,
    fontWeight: "900",
  },
  subtitle: {
    fontSize: 16,
    marginTop: 6,
    maxWidth: 230,
  },
  headerIcon: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: "center",
    justifyContent: "center",
  },
  formCard: {
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 16,
  },
  dropdownField: {
    minHeight: 58,
    borderWidth: 1,
    borderRadius: 6,
    marginBottom: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  dropdownLeftIconBox: {
    width: 42,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  dropdownTextBox: {
    flex: 1,
    justifyContent: "center",
  },
  dropdownLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 2,
  },
  dropdownValue: {
    fontSize: 16,
    fontWeight: "600",
  },
  dropdownRightIconBox: {
    width: 34,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  input: {
    marginBottom: 14,
  },
  workspacePickerWrap: {
    marginBottom: 0,
  },
  projectPickerWrap: {
    marginBottom: 0,
  },
  selectedProjectBox: {
    minHeight: 58,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  selectedProjectTextBox: {
    flex: 1,
    marginLeft: 10,
  },
  selectedProjectLabel: {
    fontSize: 12,
    fontWeight: "800",
  },
  selectedProjectName: {
    marginTop: 2,
    fontSize: 16,
    fontWeight: "900",
  },
  projectMenu: {
    borderRadius: 18,
    maxHeight: 280,
  },
  assigneePickerButton: {
    minHeight: 58,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  assigneePickerTextBox: {
    flex: 1,
    marginLeft: 12,
    minWidth: 0,
  },
  assigneePickerLabel: {
    fontSize: 15,
    fontWeight: "900",
  },
  assigneePickerSubtitle: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: "700",
  },
  memberLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: -6,
    marginBottom: 10,
  },
  memberLoadingText: {
    marginLeft: 8,
    fontWeight: "700",
  },
  memberSuggestionBox: {
    borderWidth: 1,
    borderRadius: 16,
    marginTop: -8,
    marginBottom: 14,
    overflow: "hidden",
  },
  memberSuggestionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  memberSuggestionTextBox: {
    marginLeft: 10,
    flex: 1,
  },
  memberSuggestionName: {
    fontSize: 15,
    fontWeight: "900",
  },
  memberSuggestionEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  calendarWrap: {
    marginBottom: 4,
  },
  clearDateButton: {
    alignSelf: "flex-start",
    marginTop: -8,
    marginBottom: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 10,
  },
  segment: {
    marginBottom: 16,
  },
  previewBox: {
    borderRadius: 22,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  previewIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
  },
  previewTextBox: {
    flex: 1,
    marginLeft: 14,
  },
  previewTitle: {
    fontSize: 18,
    fontWeight: "900",
  },
  previewSubtitle: {
    marginTop: 4,
  },
  previewChipRow: {
    flexDirection: "row",
    marginTop: 10,
  },
  previewChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginRight: 8,
  },
  previewChipText: {
    fontSize: 12,
    fontWeight: "900",
  },
  createButton: {
    borderRadius: 16,
  },
  buttonContent: {
    paddingVertical: 7,
  },
  cancelButton: {
    marginTop: 8,
  },
});
