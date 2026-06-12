import React from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ScrollView,
  StyleSheet,
  View,
  TouchableOpacity,
  Alert,
  Linking,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
  Modal,
} from "react-native";
import {
  Text,
  Button,
  Checkbox,
  TextInput,
  Snackbar,
} from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import {
  addTaskCommentThunk,
  updateTaskCommentThunk,
  deleteTaskCommentThunk,
  toggleTaskCommentReactionThunk,
  assignTaskThunk,
  deleteTaskAttachmentThunk,
  deleteTaskThunk,
  fetchMyTasks,
  fetchTaskAttachmentsThunk,
  fetchTaskCommentsThunk,
  fetchTasks,
  selectCurrentUser,
  selectMyTasks,
  selectProjects,
  selectTasks,
  selectWorkspaces,
  setSelectedWorkspace,
  updateTaskStatusThunk,
  updateTaskThunk,
  uploadTaskAttachmentThunk,
} from "../redux-thunk";
import { API_BASE_URL, apiRequest, getAccessToken } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const CYAN = "#06B6D4";
const GREEN = "#16A34A";
const ORANGE = "#F97316";
const RED = "#EF4444";

function sameId(a, b) {
  return a && b && String(a) === String(b);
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

function DetailPill({ icon, label, value, color, theme, isDarkMode }) {
  return (
    <View
      style={[
        styles.detailPill,
        {
          backgroundColor: isDarkMode ? "#111827" : `${color}16`,
          borderColor: isDarkMode ? "#334155" : "transparent",
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={color} />

      <View style={styles.detailPillText}>
        <Text style={[styles.detailLabel, { color: theme.subText }]}>
          {label}
        </Text>
        <Text style={[styles.detailValue, { color }]}>{value}</Text>
      </View>
    </View>
  );
}


function getAttachmentSizeText(item) {
  const size = item.size || item.sizeBytes || item.fileSize;
  return size ? `${Math.round(Number(size) / 1024)} KB` : "File";
}

function getAttachmentFileName(item = {}) {
  const rawName = item.name || item.originalName || item.filename || item.fileName || "attachment";
  return String(rawName)
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, " ")
    .trim() || "attachment";
}

function buildAttachmentUrl(item, mode = "view") {
  const id = item.id || item._id || item.attachmentId || item.fileId;
  if (id && !String(id).startsWith("local-")) {
    return `${API_BASE_URL}/api/core/attachments/${encodeURIComponent(id)}/${mode === "download-page" ? "download-page" : mode === "download" ? "download" : "view"}`;
  }

  const rawUrl =
    (mode === "download"
      ? item.downloadUrl || item.downloadURL || item.url || item.fileUrl || item.storageUrl || item.uri || item.path
      : item.viewUrl || item.previewUrl || item.url || item.fileUrl || item.storageUrl || item.uri || item.downloadUrl || item.path);

  if (rawUrl && /^https?:\/\//i.test(rawUrl)) return rawUrl;
  if (rawUrl && rawUrl.startsWith("/")) return `${API_BASE_URL}${rawUrl}`;
  return null;
}

function AttachmentCard({ item, theme, isDarkMode, onView, onDownload, onDelete }) {
  const sizeText = getAttachmentSizeText(item);
  return (
    <LinearGradient
      colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
      style={[styles.attachmentCard, { borderColor: theme.cardBorder }]}
    >
      <View style={styles.attachmentIcon}>
        <MaterialCommunityIcons name="paperclip" size={22} color={BLUE} />
      </View>

      <View style={styles.attachmentContent}>
        <Text style={[styles.attachmentName, { color: theme.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.attachmentMeta, { color: theme.subText }]}>
          {sizeText}
        </Text>

        <View style={styles.attachmentActionRow}>
          <TouchableOpacity style={styles.attachmentAction} onPress={() => onView(item)}>
            <MaterialCommunityIcons name="eye-outline" size={17} color={BLUE} />
            <Text style={[styles.attachmentActionText, { color: BLUE }]}>Xem</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.attachmentAction} onPress={() => onDownload(item)}>
            <MaterialCommunityIcons name="download-outline" size={17} color={TEAL} />
            <Text style={[styles.attachmentActionText, { color: TEAL }]}>Tải</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.attachmentAction} onPress={() => onDelete(item)}>
            <MaterialCommunityIcons name="delete-outline" size={17} color={RED} />
            <Text style={[styles.attachmentActionText, { color: RED }]}>Xóa</Text>
          </TouchableOpacity>
        </View>
      </View>
    </LinearGradient>
  );
}

const COMMENT_REACTIONS = ["👍", "❤️", "😂", "🎉"];

function CommentCard({ item, theme, isDarkMode, onEdit, onDelete, onReaction }) {
  const reactionCounts = item.reactionCounts || {};
  const myReactions = Array.isArray(item.myReactions) ? item.myReactions : [];

  return (
    <LinearGradient
      colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
      style={[
        styles.commentCard,
        {
          borderColor: theme.cardBorder,
        },
      ]}
    >
      <View style={styles.commentAvatar}>
        <Text style={styles.commentAvatarText}>
          {item.user?.charAt(0)?.toUpperCase() || "U"}
        </Text>
      </View>

      <View style={styles.commentContent}>
        <View style={styles.commentHeaderRow}>
          <Text style={[styles.commentUser, { color: theme.text }]} numberOfLines={1}>
            {item.user}
          </Text>

          <View style={styles.commentActionIcons}>
            <TouchableOpacity onPress={() => onEdit(item)} style={styles.commentIconButton}>
              <MaterialCommunityIcons name="pencil-outline" size={18} color={BLUE} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onDelete(item)} style={styles.commentIconButton}>
              <MaterialCommunityIcons name="delete-outline" size={18} color={RED} />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.commentMessage, { color: theme.subText }]}>
          {item.message}
        </Text>

        <View style={styles.reactionRow}>
          {COMMENT_REACTIONS.map((emoji) => {
            const count = Number(reactionCounts[emoji] || 0);
            const active = myReactions.includes(emoji);
            return (
              <TouchableOpacity
                key={emoji}
                activeOpacity={0.8}
                style={[
                  styles.reactionChip,
                  {
                    backgroundColor: active ? `${TEAL}18` : isDarkMode ? "#111827" : "#F1F5F9",
                    borderColor: active ? TEAL : theme.cardBorder,
                  },
                ]}
                onPress={() => onReaction(item, emoji, active)}
              >
                <Text style={styles.reactionEmoji}>{emoji}</Text>
                {count > 0 ? (
                  <Text style={[styles.reactionCount, { color: active ? TEAL : theme.subText }]}>
                    {count}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </LinearGradient>
  );
}

export default function TaskDetailScreen({ route, navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);

  const { taskId } = route.params || {};
  const dispatch = useDispatch();
  const tasks = useSelector(selectTasks);
  const myTasks = useSelector(selectMyTasks);
  const projects = useSelector(selectProjects);
  const workspaces = useSelector(selectWorkspaces);
  const currentUser = useSelector(selectCurrentUser);
  const userName = currentUser?.fullName || currentUser?.name || "Người dùng";
  const task = React.useMemo(() => {
    const allKnownTasks = [...(tasks || []), ...(myTasks || [])];
    const foundTask = allKnownTasks.find((item) => String(item.id || item._id || item.taskId) === String(taskId));
    if (foundTask) return foundTask;

    return {
      id: "",
      title: "Task not found",
      description: "Không tìm thấy task hoặc database chưa có dữ liệu.",
      project: "No project",
      status: "Todo",
      priority: "Medium",
      assignee: "Unassigned",
      deadline: "N/A",
      comments: [],
      attachments: [],
    };
  }, [tasks, myTasks, taskId]);

  const [visible, setVisible] = React.useState(false);
  const [comment, setComment] = React.useState("");
  const [comments, setComments] = React.useState(task.comments || []);
  const [commentLoading, setCommentLoading] = React.useState(false);
  const [editCommentModalVisible, setEditCommentModalVisible] = React.useState(false);
  const [editingComment, setEditingComment] = React.useState(null);
  const [editCommentText, setEditCommentText] = React.useState("");
  const [attachmentLoading, setAttachmentLoading] = React.useState(false);
  const [attachments, setAttachments] = React.useState(task.attachments || []);
  const [editModalVisible, setEditModalVisible] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState(task.title || "");
  const [editDescription, setEditDescription] = React.useState(task.description || "");
  const [editStatus, setEditStatus] = React.useState(task.status || "Todo");
  const [editPriority, setEditPriority] = React.useState(task.priority || "Medium");
  const [assigneeModalVisible, setAssigneeModalVisible] = React.useState(false);
  const [assigneeLoading, setAssigneeLoading] = React.useState(false);
  const [taskMemberOptions, setTaskMemberOptions] = React.useState([]);
  const [localAssignee, setLocalAssignee] = React.useState(null);
  const previousTaskIdRef = React.useRef(task.id);

  const mergeAttachments = React.useCallback((currentList = [], nextList = []) => {
    const map = new Map();
    [...currentList, ...nextList].forEach((item) => {
      const key = String(item.id || item._id || item.attachmentId || item.fileId || item.name || Math.random());
      map.set(key, { ...(map.get(key) || {}), ...item });
    });
    return Array.from(map.values());
  }, []);

  const getAssigneeId = React.useCallback((value = task) => {
    const assignee = value.assignee;
    return (
      value.assigneeId ||
      value.assignedTo ||
      value.assignedToId ||
      value.assigneeUserId ||
      assignee?.id ||
      assignee?._id ||
      assignee?.userId ||
      assignee?.memberId ||
      null
    );
  }, [task]);

  const getAssigneeName = React.useCallback((value = task, fallbackAssignee = localAssignee) => {
    const assignee = value.assignee;
    return (
      fallbackAssignee?.fullName ||
      fallbackAssignee?.name ||
      fallbackAssignee?.email ||
      value.assigneeName ||
      value.assignedToName ||
      (typeof assignee === "string" && assignee !== "Unassigned" ? assignee : "") ||
      assignee?.fullName ||
      assignee?.name ||
      assignee?.displayName ||
      assignee?.email ||
      "Unassigned"
    );
  }, [task, localAssignee]);

  const displayedAssigneeId = getAssigneeId(task);
  const rawDisplayedAssigneeName = getAssigneeName(task);
  const currentUserIdForAssignee = currentUser?.id || currentUser?._id || currentUser?.userId;
  const isCurrentUserAssignee = sameId(displayedAssigneeId, currentUserIdForAssignee);
  const displayedAssigneeName = isCurrentUserAssignee && (!rawDisplayedAssigneeName || rawDisplayedAssigneeName === "Unassigned")
    ? (currentUser?.fullName || currentUser?.name || currentUser?.email || "Current user")
    : rawDisplayedAssigneeName;
  const taskProject = React.useMemo(() => {
    const pid = task.projectId || task.project?.id || task.project?._id;
    return projects.find((project) => sameId(project.id || project._id || project.projectId, pid));
  }, [projects, task.projectId, task.project]);
  const taskWorkspaceId =
    task.workspaceId ||
    task.workspace?.id ||
    task.workspace?._id ||
    taskProject?.workspaceId ||
    taskProject?.workspace?.id ||
    taskProject?.workspace?._id;
  const taskWorkspace = workspaces.find((workspace = {}) => sameId(workspace.id || workspace._id || workspace.workspaceId, taskWorkspaceId));
  const taskWorkspaceRole = taskWorkspace?.role || taskWorkspace?.myRole || taskWorkspace?.memberRole || taskWorkspace?.userRole || "";
  const taskProjectRole = getProjectRoleForUser(taskProject || {}, currentUser);
  const canManageTask = Boolean(task.id) && (isWorkspaceManagerRole(taskWorkspaceRole) || taskProjectRole === "manager");
  const canEditTask = canManageTask;
  const canDeleteTask = canManageTask;
  const canChangeDoneStatus = canManageTask || isCurrentUserAssignee;
  const canUploadAttachment = canManageTask || isCurrentUserAssignee;
  const canDeleteAttachment = canManageTask;

  React.useEffect(() => {
    const taskChanged = previousTaskIdRef.current !== task.id;
    previousTaskIdRef.current = task.id;

    setEditTitle(task.title || "");
    setEditDescription(task.description || "");
    setEditStatus(task.status || "Todo");
    setEditPriority(task.priority || "Medium");

    if (taskChanged) {
      setComments(task.comments || []);
      setAttachments(task.attachments || []);
      setLocalAssignee(null);
    } else {
      if (Array.isArray(task.comments) && task.comments.length > 0) {
        setComments(task.comments);
      }
      if (Array.isArray(task.attachments) && task.attachments.length > 0) {
        setAttachments((prev) => mergeAttachments(prev, task.attachments));
      }
    }
  }, [task.id, task.title, task.description, task.status, task.priority, mergeAttachments]);

  React.useEffect(() => {
    if (taskWorkspaceId) {
      dispatch(setSelectedWorkspace(taskWorkspaceId));
      dispatch(fetchTasks(task.projectId || undefined)).catch?.(() => null);
    }
  }, [dispatch, taskWorkspaceId, task.projectId]);

  React.useEffect(() => {
    if (!task.id) return;

    setCommentLoading(true);
    dispatch(fetchTaskCommentsThunk({ taskId: task.id, workspaceId: taskWorkspaceId }))
      .unwrap()
      .then((result) => setComments(result.comments || []))
      .catch((error) => {
        console.log("Fetch task comments error:", error);
      })
      .finally(() => setCommentLoading(false));
  }, [dispatch, task.id, taskWorkspaceId]);

  React.useEffect(() => {
    if (!task.id) return;

    setAttachmentLoading(true);
    dispatch(fetchTaskAttachmentsThunk({ taskId: task.id, workspaceId: taskWorkspaceId }))
      .unwrap()
      .then((result) => {
        const latest = result.attachments || [];
        setAttachments((prev) => {
          if (result.preserveIfEmpty && latest.length === 0 && prev.length > 0) {
            return prev;
          }
          return latest.length > 0 ? mergeAttachments(prev, latest) : latest;
        });
      })
      .catch((error) => {
        console.log("Fetch task attachments error:", error);
      })
      .finally(() => setAttachmentLoading(false));
  }, [dispatch, task.id, taskWorkspaceId, mergeAttachments]);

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


  const refreshTasks = async () => {
    await Promise.all([
      dispatch(fetchTasks()).unwrap().catch(() => null),
      dispatch(fetchMyTasks()).unwrap().catch(() => null),
    ]);
  };


  const normalizeMemberOption = (member = {}) => {
    const user = member.userId && typeof member.userId === "object"
      ? member.userId
      : member.user || member.member || member.profile || member.account || member.userInfo || {};
    const id =
      (member.userId && typeof member.userId !== "object" ? member.userId : null) ||
      member.memberId ||
      member.accountId ||
      user.id ||
      user._id ||
      user.userId ||
      user.memberId ||
      user.accountId ||
      member.id ||
      member._id;
    const email = member.email || user.email || member.mail || user.mail || "";
    const name =
      member.fullName ||
      member.name ||
      member.displayName ||
      member.username ||
      user.fullName ||
      user.name ||
      user.displayName ||
      user.username ||
      email ||
      (id ? `User ${String(id).slice(-6)}` : "Unknown user");

    return {
      ...member,
      id,
      userId: id,
      fullName: name,
      name,
      email,
      role: member.projectRole || member.workspaceRole || member.memberRole || member.role || "member",
    };
  };

  const hasRealMemberName = (member = {}) => {
    const name = String(member.fullName || member.name || "").trim();
    const email = String(member.email || "").trim();
    return Boolean(email || (name && name !== "Unknown user" && !/^User\s+[a-f0-9]+$/i.test(name)));
  };

  const mergeMemberOptions = (baseMembers = [], extraMembers = []) => {
    const map = new Map();
    [...baseMembers, ...extraMembers].map(normalizeMemberOption).forEach((member) => {
      const key = String(member.id || member.email || member.name || "");
      if (!key) return;
      const current = map.get(key);
      if (!current || (!hasRealMemberName(current) && hasRealMemberName(member))) {
        map.set(key, { ...(current || {}), ...member });
      } else {
        map.set(key, { ...member, ...current });
      }
    });
    return Array.from(map.values());
  };

  const uniqueMembers = (members = []) => mergeMemberOptions(members, []);

  const extractMemberList = (data) => {
    if (Array.isArray(data)) return data;
    return data?.members || data?.memberDetails || data?.users || data?.items || data?.data || data?.project?.members || data?.project?.memberDetails || [];
  };

  const fetchUsersByIds = async (ids = []) => {
    const uniqueIds = Array.from(new Set(ids.filter(Boolean).map(String)));
    const result = [];
    for (const id of uniqueIds) {
      try {
        const userData = await apiRequest(`/api/iam/users/${encodeURIComponent(id)}`);
        const user = userData?.user || userData?.account || userData;
        if (user) result.push({ ...user, id: user.id || user._id || id, userId: user.id || user._id || id });
      } catch (error) {
        console.log("Load user detail for task assignee failed:", id, error?.message || error);
      }
    }
    return result;
  };

  const fetchWorkspaceMembersForProject = async (workspaceId) => {
    if (!workspaceId) return [];
    try {
      const data = await apiRequest(`/api/iam/workspaces/${encodeURIComponent(workspaceId)}/members`);
      const list = extractMemberList(data);
      const normalized = uniqueMembers(list);
      if (normalized.length > 0) return normalized;
    } catch (error) {
      console.log("Load workspace members for task assign failed:", error?.message || error);
    }
    return [];
  };

  const getProjectMemberOptions = async () => {
    const projectId = task.projectId || task.project?.id || task.project?._id;
    if (!projectId) return [];

    const localProject = projects.find(
      (project) => String(project.id || project._id || project.projectId) === String(projectId),
    );

    let projectInfo = localProject || null;
    let members = uniqueMembers([
      ...(Array.isArray(localProject?.memberDetails) ? localProject.memberDetails : []),
      ...(Array.isArray(localProject?.members) ? localProject.members : []),
      ...(Array.isArray(localProject?.memberIds) ? localProject.memberIds.map((id) => ({ id, userId: id })) : []),
    ]);

    let lastError = null;
    try {
      const data = await apiRequest(`/api/core/projects/${encodeURIComponent(projectId)}/members`, { headers: taskWorkspaceId ? { "x-workspace-id": taskWorkspaceId } : undefined });
      const list = extractMemberList(data);
      members = mergeMemberOptions(members, list);
    } catch (error) {
      lastError = error;
      console.log("Load task assign members failed:", error?.message || error);
    }

    try {
      const pData = await apiRequest(`/api/core/projects/${encodeURIComponent(projectId)}`, { headers: taskWorkspaceId ? { "x-workspace-id": taskWorkspaceId } : undefined });
      if (pData?.project || pData) {
        projectInfo = { ...(projectInfo || {}), ...(pData?.project || pData) };
      }
    } catch (error) {}

    const workspaceId =
      projectInfo?.workspaceId ||
      projectInfo?.workspace?._id ||
      projectInfo?.workspace?.id ||
      projectInfo?.workspace?.workspaceId ||
      task.workspaceId ||
      task.workspace?._id ||
      task.workspace?.id;

    const workspaceMembers = await fetchWorkspaceMembersForProject(workspaceId);
    if (workspaceMembers.length > 0) {
      const projectIds = new Set(members.map((member) => String(member.id || member.userId || "")).filter(Boolean));
      const projectEmails = new Set(members.map((member) => String(member.email || "").toLowerCase()).filter(Boolean));
      const matchedWorkspaceMembers = workspaceMembers.filter((member) => {
        const id = String(member.id || member.userId || "");
        const email = String(member.email || "").toLowerCase();
        return (id && projectIds.has(id)) || (email && projectEmails.has(email));
      });

      members = mergeMemberOptions(members, matchedWorkspaceMembers);

      const stillMissingNames = members.length > 0 && members.every((member) => !hasRealMemberName(member));
      if (stillMissingNames) {
        // Một số API project chỉ trả membershipId/role, không trả userId.
        // Khi đó dùng danh sách member của workspace để hiển thị tên/email cho người dùng chọn.
      }
    }

    const membersNeedingName = members.filter((member) => !hasRealMemberName(member));
    if (membersNeedingName.length > 0) {
      const userDetails = await fetchUsersByIds(membersNeedingName.map((member) => member.id || member.userId));
      members = mergeMemberOptions(members, userDetails);
    }

    const cleanedMembers = members.filter((member) => member.id || member.email).map(normalizeMemberOption);
    if (cleanedMembers.length > 0) return cleanedMembers;

    throw lastError || new Error("Không lấy được danh sách member của project.");
  };

  React.useEffect(() => {
    const currentName = String(displayedAssigneeName || '').trim().toLowerCase();
    if (!displayedAssigneeId || (currentName && currentName !== 'unassigned')) return;

    let cancelled = false;
    const resolveAssigneeName = async () => {
      try {
        const members = await getProjectMemberOptions();
        const matched = members.find((member) =>
          String(member.id || member.userId || member._id || member.memberId || '') === String(displayedAssigneeId)
        );
        if (!cancelled && matched) {
          setLocalAssignee(normalizeMemberOption(matched));
        }
      } catch (error) {
        console.log('Auto resolve assignee name failed:', error?.message || error);
      }
    };

    resolveAssigneeName();
    return () => {
      cancelled = true;
    };
  }, [displayedAssigneeId, displayedAssigneeName, task.projectId, taskWorkspaceId, projects.length]);

  const handleOpenAssigneeModal = async () => {
    if (!canEditTask) {
      setVisible(true);
      return;
    }

    if (!task.id) {
      Alert.alert("Lỗi", "Không tìm thấy taskId để phân công.");
      return;
    }

    try {
      setAssigneeLoading(true);
      setAssigneeModalVisible(true);
      const members = await getProjectMemberOptions();
      setTaskMemberOptions(members);
    } catch (error) {
      console.log("Open assign modal error:", error);
      Alert.alert("Không lấy được member", error.message || "Vui lòng kiểm tra lại project members.");
      setTaskMemberOptions([]);
    } finally {
      setAssigneeLoading(false);
    }
  };

  const handleAssignMember = async (member) => {
    const assigneeId = member.id || member.userId || member._id || member.memberId;
    if (!assigneeId) {
      Alert.alert("Lỗi", "Không tìm thấy userId của member.");
      return;
    }

    try {
      setAssigneeLoading(true);
      await dispatch(assignTaskThunk({ id: task.id, workspaceId: taskWorkspaceId, assigneeId, member })).unwrap();
      setLocalAssignee(normalizeMemberOption(member));
      // Không reload ngay sau khi assign để tránh API list task chỉ trả assigneeId
      // làm mất tên vừa chọn trên màn hình chi tiết.
      setAssigneeModalVisible(false);
      Alert.alert("Thành công", `Đã phân công task cho ${member.fullName || member.name || member.email}.`);
    } catch (error) {
      console.log("Assign task error:", error);
      Alert.alert("Không phân công được task", error.message || "API assign task thất bại");
    } finally {
      setAssigneeLoading(false);
    }
  };

  const handleRemoveAssignee = async () => {
    Alert.alert("Chưa hỗ trợ", "Backend hiện chưa có endpoint bỏ phân công task.");
    return;

    if (!canEditTask) {
      setVisible(true);
      return;
    }

    Alert.alert("Bỏ phân công", "Bạn có chắc muốn bỏ người được giao task này không?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Bỏ phân công",
        style: "destructive",
        onPress: async () => {
          try {
            setAssigneeLoading(true);
            try {
              throw new Error("Backend hiện chưa có endpoint bỏ phân công task.");
            } catch (assignError) {
              console.log("Remove assignee via assign endpoint failed, fallback update task:", assignError);
              await dispatch(updateTaskThunk({ 
                id: task.id, 
                workspaceId: taskWorkspaceId,
                assignee: null,
                title: task.title || "",
                priority: (task.priority || "medium").toLowerCase(),
                estimatedMinutes: task.estimatedMinutes || 0
              })).unwrap();
            }
            setLocalAssignee(null);
            await refreshTasks();
            Alert.alert("Thành công", "Task đã chuyển về chưa phân công.");
          } catch (error) {
            console.log("Remove assignee error:", error);
            Alert.alert("Không bỏ phân công được", error.message || "API cập nhật task thất bại");
          } finally {
            setAssigneeLoading(false);
          }
        },
      },
    ]);
  };

  const handleMarkTaskDone = () => {
    if (!canChangeDoneStatus) {
      Alert.alert("Không có quyền", "Bạn chỉ được hoàn thành task được giao cho chính bạn.");
      return;
    }

    if (!task.id) {
      Alert.alert("Lỗi", "Không tìm thấy taskId để cập nhật.");
      return;
    }

    if (task.status === "Done") {
      Alert.alert("Thông báo", "Task này đã Done rồi.");
      return;
    }

    Alert.alert("Hoàn thành task", "Bạn có chắc muốn chuyển task này sang Done không?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Done",
        onPress: async () => {
          try {
            await dispatch(updateTaskStatusThunk({ id: task.id, workspaceId: taskWorkspaceId, status: "Done" })).unwrap();
            await refreshTasks();
            Alert.alert("Thành công", "Task đã chuyển sang Done.");
          } catch (error) {
            console.log("Update status error:", error);
            Alert.alert("Không cập nhật được task", error.message || "API cập nhật task thất bại");
          }
        },
      },
    ]);
  };

  const handleEditTask = () => {
    if (!canEditTask) {
      setVisible(true);
      return;
    }

    if (!task.id) {
      Alert.alert("Lỗi", "Không tìm thấy taskId để sửa.");
      return;
    }

    setEditTitle(task.title || "");
    setEditDescription(task.description || "");
    setEditStatus(task.status || "Todo");
    setEditPriority(task.priority || "Medium");
    setEditModalVisible(true);
  };

  const handleSaveEditTask = async () => {
    const title = editTitle.trim();
    if (!title) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập title task.");
      return;
    }

    if (task.status === "Done" && editStatus !== "Done" && !canChangeDoneStatus) {
      Alert.alert("Không có quyền", "Không tìm thấy task hợp lệ trong workspace hiện tại.");
      return;
    }

    try {
      await dispatch(
        updateTaskThunk({
          id: task.id,
          workspaceId: taskWorkspaceId,
          title,
          description: editDescription.trim(),
          priority: editPriority.toLowerCase(),
          status: editStatus.toLowerCase().replace(' ', '_'),
          estimatedMinutes: 0,
        }),
      ).unwrap();
      await refreshTasks();
      setEditModalVisible(false);
      Alert.alert("Thành công", "Task đã được cập nhật.");
    } catch (error) {
      console.log("Edit task error:", error);
      Alert.alert("Không sửa được task", error.message || "API sửa task thất bại");
    }
  };

  const handleDeleteTask = () => {
    if (!canDeleteTask) {
      setVisible(true);
      return;
    }

    if (!task.id) {
      Alert.alert("Lỗi", "Không tìm thấy taskId để xóa.");
      return;
    }

    Alert.alert("Xóa task", "Bạn có chắc muốn xóa task này không?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          try {
            await dispatch(deleteTaskThunk({ id: task.id, workspaceId: taskWorkspaceId })).unwrap();
            await refreshTasks();
            Alert.alert("Thành công", "Task đã được xóa khỏi MongoDB.", [
              {
                text: "OK",
                onPress: () => {
                  if (navigation.canGoBack()) {
                    navigation.goBack();
                  } else {
                    navigation.navigate("MainTabs", { screen: "Tasks" });
                  }
                },
              },
            ]);
          } catch (error) {
            console.log("Delete task error:", error);
            Alert.alert("Không xóa được task", error.message || "API xóa task thất bại");
          }
        },
      },
    ]);
  };

  const handleAddComment = async () => {
    const message = comment.trim();
    if (!message) return;

    if (!task.id) {
      Alert.alert("Lỗi", "Không tìm thấy taskId để gửi comment.");
      return;
    }

    try {
      setCommentLoading(true);
      const result = await dispatch(
        addTaskCommentThunk({ taskId: task.id, workspaceId: taskWorkspaceId, message }),
      ).unwrap();

      if (Array.isArray(result.comments)) {
        setComments(result.comments);
      } else {
        setComments((prev) =>
          prev.some((item) => item.id === result.comment.id)
            ? prev
            : [...prev, result.comment],
        );
      }
      setComment("");
    } catch (error) {
      console.log("Add comment error:", error);
      Alert.alert(
        "Không gửi được comment",
        error.message || "API tạo comment thất bại",
      );
    } finally {
      setCommentLoading(false);
    }
  };


  const handleOpenEditComment = (item) => {
    setEditingComment(item);
    setEditCommentText(item.message || "");
    setEditCommentModalVisible(true);
  };

  const handleSaveEditComment = async () => {
    const message = editCommentText.trim();
    const commentId = editingComment?.id || editingComment?._id || editingComment?.commentId;
    if (!message || !commentId) return;

    try {
      setCommentLoading(true);
      const result = await dispatch(
        updateTaskCommentThunk({ taskId: task.id, workspaceId: taskWorkspaceId, commentId, message }),
      ).unwrap();
      setComments((prev) =>
        prev.map((item) => (String(item.id) === String(commentId) ? { ...item, ...result.comment } : item)),
      );
      setEditCommentModalVisible(false);
      setEditingComment(null);
      setEditCommentText("");
    } catch (error) {
      console.log("Update comment error:", error);
      Alert.alert("Không sửa được comment", error.message || "API sửa comment thất bại");
    } finally {
      setCommentLoading(false);
    }
  };

  const handleDeleteComment = (item) => {
    const commentId = item.id || item._id || item.commentId;
    if (!commentId) {
      Alert.alert("Lỗi", "Không tìm thấy commentId để xóa.");
      return;
    }

    Alert.alert("Xóa comment", "Bạn có chắc muốn xóa comment này không?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          try {
            setCommentLoading(true);
            await dispatch(deleteTaskCommentThunk({ taskId: task.id, workspaceId: taskWorkspaceId, commentId })).unwrap();
            setComments((prev) => prev.filter((commentItem) => String(commentItem.id) !== String(commentId)));
          } catch (error) {
            console.log("Delete comment error:", error);
            Alert.alert("Không xóa được comment", error.message || "API xóa comment thất bại");
          } finally {
            setCommentLoading(false);
          }
        },
      },
    ]);
  };

  const handleToggleCommentReaction = async (item, emoji, reacted) => {
    const commentId = item.id || item._id || item.commentId;
    if (!commentId) return;

    const optimistic = (commentItem) => {
      if (String(commentItem.id) !== String(commentId)) return commentItem;
      const reactionCounts = { ...(commentItem.reactionCounts || {}) };
      const myReactions = Array.isArray(commentItem.myReactions) ? [...commentItem.myReactions] : [];
      reactionCounts[emoji] = Math.max(0, Number(reactionCounts[emoji] || 0) + (reacted ? -1 : 1));
      return {
        ...commentItem,
        reactionCounts,
        myReactions: reacted
          ? myReactions.filter((value) => value !== emoji)
          : Array.from(new Set([...myReactions, emoji])),
      };
    };

    setComments((prev) => prev.map(optimistic));

    try {
      const result = await dispatch(
        toggleTaskCommentReactionThunk({ taskId: task.id, workspaceId: taskWorkspaceId, commentId, emoji, reacted }),
      ).unwrap();
      if (result.comment) {
        setComments((prev) =>
          prev.map((commentItem) =>
            String(commentItem.id) === String(commentId) ? { ...commentItem, ...result.comment } : commentItem,
          ),
        );
      }
    } catch (error) {
      console.log("Toggle reaction error:", error);
      setComments((prev) =>
        prev.map((commentItem) =>
          String(commentItem.id) === String(commentId)
            ? {
                ...commentItem,
                reactionCounts: item.reactionCounts || {},
                myReactions: item.myReactions || [],
              }
            : commentItem,
        ),
      );
      Alert.alert("Không reaction được", error.message || "API reaction comment thất bại");
    }
  };


  const handlePickAttachment = async () => {
    if (!canUploadAttachment) {
      Alert.alert("Không có quyền", "Bạn chỉ được thêm file vào task được giao cho chính bạn.");
      return;
    }

    if (!task.id) {
      Alert.alert("Lỗi", "Không tìm thấy taskId để thêm file.");
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;
      const file = result.assets?.[0] || result;
      if (!file?.uri) return;

      setAttachmentLoading(true);
      const response = await dispatch(
        uploadTaskAttachmentThunk({ taskId: task.id, workspaceId: taskWorkspaceId, file }),
      ).unwrap();

      if (response.attachment) {
        setAttachments((prev) => mergeAttachments(prev, [response.attachment]));
      }

      // Reload ngầm để lấy dữ liệu thật từ backend. Nếu backend trả rỗng ngay sau upload
      // thì vẫn giữ file vừa upload trên UI, tránh hiện lại "Chưa có file đính kèm".
      try {
        const latest = await dispatch(fetchTaskAttachmentsThunk({ taskId: task.id, workspaceId: taskWorkspaceId })).unwrap();
        const latestList = latest.attachments || [];
        if (latestList.length > 0) {
          setAttachments((prev) => mergeAttachments(prev, latestList));
        }
      } catch (reloadError) {
        console.log("Reload attachments after upload failed:", reloadError);
      }

      await refreshTasks();
      Alert.alert("Thành công", "Đã thêm file vào task.");
    } catch (error) {
      console.log("Upload attachment error:", error);
      Alert.alert(
        "Không thêm được file",
        error.message || "API upload file thất bại",
      );
    } finally {
      setAttachmentLoading(false);
    }
  };


  const openAttachmentUrl = async (item, mode) => {
    const baseUrl = buildAttachmentUrl(item, mode);
    if (!baseUrl) {
      Alert.alert("Không mở được file", "File này chưa có đường dẫn để mở hoặc tải.");
      return;
    }

    try {
      const token = await getAccessToken();
      const separator = baseUrl.includes("?") ? "&" : "?";
      const url = token ? `${baseUrl}${separator}access_token=${encodeURIComponent(token)}` : baseUrl;
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) throw new Error("Cannot open URL");
      await Linking.openURL(url);
    } catch (error) {
      console.log("Open attachment error:", error);
      Alert.alert(
        (mode === "download" || mode === "download-page") ? "Không tải được file" : "Không mở được file",
        "Không mở được file. Hãy kiểm tra lại backend attachment view/download route.",
      );
    }
  };

  const handleViewAttachment = (item) => openAttachmentUrl(item, "view");

  const handleDownloadAttachment = async (item) => {
    const baseUrl = buildAttachmentUrl(item, "download-page");
    if (!baseUrl) {
      Alert.alert("Không tải được file", "File này chưa có đường dẫn tải về.");
      return;
    }

    // Không thêm dependency mới để Docker build không phải tải package mới.
    // Backend route /download đã trả Content-Disposition: attachment,
    // nên Linking.openURL sẽ mở trình duyệt/hệ thống để lưu file.
    return openAttachmentUrl(item, "download-page");
  };

  const handleDeleteAttachment = (item) => {
    if (!canDeleteAttachment) {
      Alert.alert("Không có quyền", "Chỉ manager/admin mới được xóa file đính kèm.");
      return;
    }

    const attachmentId = item.id || item._id || item.attachmentId || item.fileId;
    if (!attachmentId) {
      Alert.alert("Lỗi", "Không tìm thấy attachmentId để xóa.");
      return;
    }

    Alert.alert("Xóa file", `Bạn có chắc muốn xóa file ${item.name || "này"} không?`, [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          try {
            setAttachmentLoading(true);
            await dispatch(deleteTaskAttachmentThunk({ taskId: task.id, workspaceId: taskWorkspaceId, attachmentId })).unwrap();
            setAttachments((prev) =>
              prev.filter((file) => String(file.id || file._id || file.attachmentId || file.fileId) !== String(attachmentId)),
            );
            try {
              const latest = await dispatch(fetchTaskAttachmentsThunk({ taskId: task.id, workspaceId: taskWorkspaceId })).unwrap();
              if ((latest.attachments || []).length > 0) {
                setAttachments(latest.attachments || []);
              }
            } catch (reloadError) {
              console.log("Reload attachments after delete failed:", reloadError);
            }
            Alert.alert("Thành công", "Đã xóa file đính kèm.");
          } catch (error) {
            console.log("Delete attachment error:", error);
            Alert.alert("Không xóa được file", error.message || "API xóa file thất bại");
          } finally {
            setAttachmentLoading(false);
          }
        },
      },
    ]);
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
            isDarkMode ? theme.tealCard : ["#F0FDFA", "#ECFEFF", "#F8FAFC"]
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
          <View style={styles.circleOne} />
          <View style={styles.circleTwo} />

          <View style={styles.headerTop}>
            <View
              style={[
                styles.headerIcon,
                { backgroundColor: `${statusColor}18` },
              ]}
            >
              <MaterialCommunityIcons
                name="clipboard-check-outline"
                size={42}
                color={statusColor}
              />
            </View>

            <View style={styles.headerTextBox}>
              <Text style={[styles.title, { color: theme.text }]}>
                {task.title}
              </Text>
              <Text style={[styles.description, { color: theme.subText }]}>
                {task.description}
              </Text>
            </View>
          </View>

          <View style={styles.tagRow}>
            <View
              style={[
                styles.statusChip,
                { backgroundColor: `${statusColor}18` },
              ]}
            >
              <Text style={[styles.statusText, { color: statusColor }]}>
                {task.status}
              </Text>
            </View>

            <View
              style={[
                styles.statusChip,
                { backgroundColor: `${priorityColor}18` },
              ]}
            >
              <Text style={[styles.statusText, { color: priorityColor }]}>
                {task.priority}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.detailGrid}>
          <DetailPill
            icon="folder-outline"
            label="Project"
            value={task.project}
            color={BLUE}
            theme={theme}
            isDarkMode={isDarkMode}
          />

          <DetailPill
            icon="account-outline"
            label="Assignee"
            value={displayedAssigneeName}
            color={TEAL}
            theme={theme}
            isDarkMode={isDarkMode}
          />

          <DetailPill
            icon="calendar-clock"
            label="Deadline"
            value={task.deadline}
            color={CYAN}
            theme={theme}
            isDarkMode={isDarkMode}
          />

          <DetailPill
            icon="flag-outline"
            label="Priority"
            value={task.priority}
            color={priorityColor}
            theme={theme}
            isDarkMode={isDarkMode}
          />
        </View>

        {(canChangeDoneStatus || canEditTask || canDeleteTask) ? (
          <View style={styles.actionRow}>
            {canChangeDoneStatus ? (
              <Button
                mode="contained"
                icon="check-circle-outline"
                buttonColor={GREEN}
                textColor="#FFFFFF"
                style={styles.actionButton}
                contentStyle={styles.buttonContent}
                onPress={handleMarkTaskDone}
              >
                Done
              </Button>
            ) : null}

            {canEditTask ? (
              <>
                <Button
                  mode="contained"
                  icon="pencil"
                  buttonColor={BLUE}
                  textColor="#FFFFFF"
                  style={styles.actionButton}
                  contentStyle={styles.buttonContent}
                  onPress={handleEditTask}
                >
                  Edit
                </Button>

                <Button
                  mode="contained"
                  icon="account-plus"
                  buttonColor={ORANGE}
                  textColor="#FFFFFF"
                  style={styles.actionButton}
                  contentStyle={styles.buttonContent}
                  onPress={handleOpenAssigneeModal}
                  loading={assigneeLoading}
                  disabled={assigneeLoading}
                >
                  Assign
                </Button>
              </>
            ) : null}

            {canDeleteTask ? (
              <TouchableOpacity
                activeOpacity={0.85}
                style={[
                  styles.deleteButton,
                  { backgroundColor: isDarkMode ? "#450A0A" : "#FEF2F2" },
                ]}
                onPress={handleDeleteTask}
              >
                <MaterialCommunityIcons
                  name="delete-outline"
                  size={24}
                  color={RED}
                />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {false && (displayedAssigneeId || localAssignee) ? (
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.removeAssigneeButton, { backgroundColor: isDarkMode ? "#1F2937" : "#F8FAFC", borderColor: theme.cardBorder }]}
            onPress={handleRemoveAssignee}
            disabled={assigneeLoading}
          >
            <MaterialCommunityIcons name="account-remove-outline" size={20} color={RED} />
            <Text style={[styles.removeAssigneeText, { color: RED }]}>Remove assignee</Text>
          </TouchableOpacity>
        ) : null}

        <Text style={[styles.sectionTitle, { color: theme.text }]}>Attachments</Text>

        <LinearGradient
          colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
          style={[styles.attachmentBox, { borderColor: theme.cardBorder }]}
        >
          {attachments.length === 0 ? (
            <View style={styles.emptyAttachmentBox}>
              <MaterialCommunityIcons name="paperclip" size={34} color={theme.subText} />
              <Text style={[styles.emptyText, { color: theme.subText }]}>
                {attachmentLoading ? "Đang tải file đính kèm..." : "Chưa có file đính kèm."}
              </Text>
            </View>
          ) : (
            attachments.map((item) => (
              <AttachmentCard
                key={item.id}
                item={item}
                theme={theme}
                isDarkMode={isDarkMode}
                onView={handleViewAttachment}
                onDownload={handleDownloadAttachment}
                onDelete={handleDeleteAttachment}
              />
            ))
          )}

          {canUploadAttachment ? (
            <Button
              mode="contained-tonal"
              icon="paperclip-plus"
              onPress={handlePickAttachment}
              loading={attachmentLoading}
              disabled={attachmentLoading}
              style={styles.addAttachmentButton}
              contentStyle={styles.smallButtonContent}
            >
              Add Attachment
            </Button>
          ) : null}
        </LinearGradient>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Comments
        </Text>

        {commentLoading && comments.length === 0 ? (
          <LinearGradient
            colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
            style={styles.emptyCommentBox}
          >
            <MaterialCommunityIcons
              name="comment-processing-outline"
              size={36}
              color={theme.subText}
            />
            <Text style={[styles.emptyText, { color: theme.subText }]}>
              Đang tải comment...
            </Text>
          </LinearGradient>
        ) : comments.length === 0 ? (
          <LinearGradient
            colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
            style={styles.emptyCommentBox}
          >
            <MaterialCommunityIcons
              name="comment-outline"
              size={36}
              color={theme.subText}
            />
            <Text style={[styles.emptyText, { color: theme.subText }]}>
              Chưa có comment.
            </Text>
          </LinearGradient>
        ) : (
          comments.map((item) => (
            <CommentCard
              key={item.id}
              item={item}
              theme={theme}
              isDarkMode={isDarkMode}
              onEdit={handleOpenEditComment}
              onDelete={handleDeleteComment}
              onReaction={handleToggleCommentReaction}
            />
          ))
        )}

        <LinearGradient
          colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]}
          style={styles.addCommentBox}
        >
          <TextInput
            label="Add comment"
            value={comment}
            onChangeText={setComment}
            mode="outlined"
            multiline
            style={styles.commentInput}
            left={<TextInput.Icon icon="comment-plus-outline" />}
          />

          <Button
            mode="contained"
            icon="send"
            buttonColor={TEAL}
            textColor="#FFFFFF"
            onPress={handleAddComment}
            loading={commentLoading}
            disabled={commentLoading || !comment.trim()}
            style={styles.sendButton}
            contentStyle={styles.buttonContent}
          >
            Send Comment
          </Button>
        </LinearGradient>
        </ScrollView>
      </TouchableWithoutFeedback>


      <Modal visible={editCommentModalVisible} transparent animationType="slide" onRequestClose={() => setEditCommentModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={() => setEditCommentModalVisible(false)} />
          <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.editModalCard, { borderColor: theme.cardBorder }]}> 
            <View style={styles.editModalHeader}>
              <Text style={[styles.editModalTitle, { color: theme.text }]}>Edit Comment</Text>
              <TouchableOpacity onPress={() => setEditCommentModalVisible(false)}>
                <MaterialCommunityIcons name="close-circle" size={30} color={theme.subText} />
              </TouchableOpacity>
            </View>

            <TextInput
              label="Comment"
              value={editCommentText}
              onChangeText={setEditCommentText}
              mode="outlined"
              multiline
              style={styles.editInput}
            />

            <View style={styles.editActionRow}>
              <Button mode="outlined" onPress={() => setEditCommentModalVisible(false)} style={styles.editActionButton}>Cancel</Button>
              <Button
                mode="contained"
                buttonColor={TEAL}
                textColor="#FFFFFF"
                onPress={handleSaveEditComment}
                loading={commentLoading}
                disabled={commentLoading || !editCommentText.trim()}
                style={styles.editActionButton}
              >
                Save
              </Button>
            </View>
          </LinearGradient>
        </View>
      </Modal>

      <Modal visible={editModalVisible} transparent animationType="slide" onRequestClose={() => setEditModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={() => setEditModalVisible(false)} />
          <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.editModalCard, { borderColor: theme.cardBorder }]}> 
            <View style={styles.editModalHeader}>
              <Text style={[styles.editModalTitle, { color: theme.text }]}>Edit Task</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <MaterialCommunityIcons name="close-circle" size={30} color={theme.subText} />
              </TouchableOpacity>
            </View>

            <TextInput label="Task title" value={editTitle} onChangeText={setEditTitle} mode="outlined" style={styles.editInput} />
            <TextInput label="Description" value={editDescription} onChangeText={setEditDescription} mode="outlined" multiline style={styles.editInput} />

            <Text style={[styles.editLabel, { color: theme.text }]}>Status</Text>
            <View style={styles.optionWrap}>
              {["Todo", "In Progress", "Review", "Cancelled"].map((item) => (
                <TouchableOpacity key={item} style={[styles.optionChip, editStatus === item && styles.optionChipActive]} onPress={() => setEditStatus(item)}>
                  <Text style={[styles.optionText, editStatus === item && styles.optionTextActive]}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.editLabel, { color: theme.text }]}>Priority</Text>
            <View style={styles.optionWrap}>
              {["Low", "Medium", "High"].map((item) => (
                <TouchableOpacity key={item} style={[styles.optionChip, editPriority === item && styles.optionChipActive]} onPress={() => setEditPriority(item)}>
                  <Text style={[styles.optionText, editPriority === item && styles.optionTextActive]}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Button mode="contained" buttonColor={BLUE} textColor="#FFFFFF" onPress={handleSaveEditTask} style={styles.saveEditButton}>Save changes</Button>
          </LinearGradient>
        </View>
      </Modal>

      <Modal visible={assigneeModalVisible} transparent animationType="slide" onRequestClose={() => setAssigneeModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={() => setAssigneeModalVisible(false)} />
          <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.editModalCard, { borderColor: theme.cardBorder }]}> 
            <View style={styles.editModalHeader}>
              <View>
                <Text style={[styles.editModalTitle, { color: theme.text }]}>Assign Member</Text>
                <Text style={[styles.assignSubtitle, { color: theme.subText }]}>Chọn member trong project để giao task sau khi tạo.</Text>
              </View>
              <TouchableOpacity onPress={() => setAssigneeModalVisible(false)}>
                <MaterialCommunityIcons name="close-circle" size={30} color={theme.subText} />
              </TouchableOpacity>
            </View>

            {assigneeLoading && taskMemberOptions.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.subText }]}>Đang tải project members...</Text>
            ) : taskMemberOptions.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.subText }]}>Project chưa có member để phân công.</Text>
            ) : (
              <ScrollView style={styles.assignList} showsVerticalScrollIndicator={false}>
                {taskMemberOptions.map((member) => {
                  const memberId = member.id || member.userId || member._id || member.memberId;
                  const selected = String(memberId) === String(displayedAssigneeId || localAssignee?.id || localAssignee?.userId);
                  return (
                    <TouchableOpacity
                      key={String(memberId || member.email || member.name)}
                      activeOpacity={0.85}
                      style={[styles.assignMemberItem, { backgroundColor: isDarkMode ? "#111827" : "#FFFFFF", borderColor: selected ? TEAL : theme.cardBorder }]}
                      onPress={() => handleAssignMember(member)}
                      disabled={assigneeLoading || selected}
                    >
                      <View style={[styles.assignAvatar, { backgroundColor: selected ? TEAL : BLUE }]}>
                        <Text style={styles.assignAvatarText}>{(member.fullName || member.name || member.email || "U").charAt(0).toUpperCase()}</Text>
                      </View>
                      <View style={styles.assignMemberInfo}>
                        <Text style={[styles.assignMemberName, { color: theme.text }]} numberOfLines={1}>{member.fullName || member.name || member.email}</Text>
                        <Text style={[styles.assignMemberEmail, { color: theme.subText }]} numberOfLines={1}>{member.email || member.role || "Project member"}</Text>
                      </View>
                      {selected ? (
                        <MaterialCommunityIcons name="check-circle" size={24} color={TEAL} />
                      ) : (
                        <MaterialCommunityIcons name="chevron-right" size={24} color={theme.subText} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </LinearGradient>
        </View>
      </Modal>

      <Snackbar visible={visible} onDismiss={() => setVisible(false)}>
        Bạn không có quyền thực hiện chức năng này.
      </Snackbar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,23,42,0.45)" },
  editModalCard: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, padding: 18, paddingBottom: 30 },
  editModalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  editModalTitle: { fontSize: 22, fontWeight: "900" },
  editInput: { marginBottom: 12 },
  editLabel: { fontSize: 15, fontWeight: "900", marginTop: 4, marginBottom: 8 },
  optionWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  optionChip: { borderRadius: 999, borderWidth: 1, borderColor: "#CBD5E1", paddingHorizontal: 12, paddingVertical: 8 },
  optionChipActive: { backgroundColor: "#0EA5A8", borderColor: "#0EA5A8" },
  optionText: { fontWeight: "900", color: "#64748B" },
  optionTextActive: { color: "#FFFFFF" },
  saveEditButton: { borderRadius: 16, marginTop: 4 },
  assignSubtitle: { marginTop: 4, fontSize: 13, fontWeight: "700" },
  assignList: { maxHeight: 360, marginTop: 6 },
  assignMemberItem: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 18, padding: 12, marginBottom: 10 },
  assignAvatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", marginRight: 12 },
  assignAvatarText: { color: "#FFFFFF", fontWeight: "900", fontSize: 16 },
  assignMemberInfo: { flex: 1 },
  assignMemberName: { fontWeight: "900", fontSize: 15 },
  assignMemberEmail: { marginTop: 2, fontSize: 12, fontWeight: "700" },
  removeAssigneeButton: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, marginTop: 4 },
  removeAssigneeText: { marginLeft: 6, fontWeight: "900" },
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
    left: -42,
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
    fontSize: 27,
    fontWeight: "900",
  },
  description: {
    marginTop: 6,
    lineHeight: 21,
  },
  tagRow: {
    flexDirection: "row",
    marginTop: 18,
  },
  statusChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 10,
  },
  statusText: {
    fontWeight: "900",
  },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  detailPill: {
    width: "48%",
    borderRadius: 22,
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  detailPillText: {
    flex: 1,
    marginLeft: 10,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  detailValue: {
    fontWeight: "900",
    marginTop: 2,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 8,
    gap: 10,
  },
  actionButton: {
    flex: 1,
    borderRadius: 16,
  },
  buttonContent: {
    paddingVertical: 6,
  },
  deleteButton: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "900",
    marginTop: 18,
    marginBottom: 12,
  },
  emptyText: {
    fontWeight: "700",
    textAlign: "center",
    marginTop: 8,
  },

  attachmentBox: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 14,
    marginBottom: 22,
  },
  emptyAttachmentBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
  },
  attachmentCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  attachmentIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(37,99,235,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  attachmentContent: {
    flex: 1,
    marginLeft: 12,
  },
  attachmentName: {
    fontSize: 15,
    fontWeight: "900",
  },
  attachmentMeta: {
    marginTop: 3,
    fontWeight: "700",
  },
  attachmentActionRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 9,
  },
  attachmentAction: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 3,
  },
  attachmentActionText: {
    fontWeight: "900",
    marginLeft: 4,
    fontSize: 13,
  },
  addAttachmentButton: {
    borderRadius: 16,
    marginTop: 4,
  },
  smallButtonContent: {
    paddingVertical: 5,
  },
  commentCard: {
    borderRadius: 22,
    padding: 15,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  commentAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: TEAL,
    alignItems: "center",
    justifyContent: "center",
  },
  commentAvatarText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 18,
  },
  commentContent: {
    flex: 1,
    marginLeft: 12,
  },
  commentHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  commentActionIcons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  commentIconButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  commentUser: {
    flex: 1,
    fontWeight: "900",
  },
  commentMessage: {
    marginTop: 3,
    lineHeight: 20,
  },
  reactionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  reactionChip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  reactionEmoji: {
    fontSize: 14,
  },
  reactionCount: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: "900",
  },
  emptyCommentBox: {
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
  },
  addCommentBox: {
    borderRadius: 24,
    padding: 16,
    marginTop: 8,
  },
  commentInput: {
    marginBottom: 12,
  },
  sendButton: {
    borderRadius: 16,
  },
});
