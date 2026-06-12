import React from "react";
import { ScrollView, StyleSheet, View, RefreshControl, Alert, Platform, KeyboardAvoidingView, Keyboard } from "react-native";
import { Button, Text, TextInput } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { apiRequest } from "../redux-thunk/api/client";
import { selectCurrentUser, selectProjects, selectTasks, selectWorkspaces, selectSelectedWorkspaceId, setSelectedWorkspace, inviteWorkspaceMemberThunk } from "../redux-thunk";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";
const ORANGE = "#F97316";

function getId(value) {
  if (!value) return "";
  if (typeof value === "object") return String(value.id || value._id || value.userId || value.email || "");
  return String(value);
}

function getWorkspaceRoleForUser(workspace = {}, currentUser = {}) {
  const userId = getId(currentUser.id || currentUser._id || currentUser.userId);
  const userEmail = String(currentUser.email || "").toLowerCase();
  const ownerId = getId(workspace.ownerId || workspace.createdBy || workspace.adminId || workspace.owner);

  if (userId && ownerId && userId === ownerId) return "admin";

  const memberList = Array.isArray(workspace.members) ? workspace.members : [];
  const me = memberList.find((member = {}) => {
    const rawUser = member.user || member.account || member.profile || member;
    const memberId = getId(member.userId || member.memberId || rawUser.id || rawUser._id || rawUser.userId);
    const memberEmail = String(member.email || rawUser.email || "").toLowerCase();
    return (userId && memberId && userId === memberId) || (userEmail && memberEmail && userEmail === memberEmail);
  });

  return String(me?.role || me?.memberRole || "member").toLowerCase();
}

function getUserName(value = {}) {
  if (!value) return "";
  if (typeof value !== "object") return "";
  return value.fullName || value.name || value.username || value.displayName || "";
}

function getUserEmail(value = {}) {
  if (!value) return "";
  if (typeof value !== "object") return "";
  return value.email || value.mail || "";
}

function getMemberUser(member = {}) {
  return member.user || member.userId || member.account || member.profile || member.member || member;
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function getPossibleOwnerIds(workspace = {}) {
  const rawValues = [
    workspace.ownerId,
    workspace.owner?._id,
    workspace.owner?.id,
    workspace.owner?.userId,
    workspace.adminId,
    workspace.admin?._id,
    workspace.admin?.id,
    workspace.admin?.userId,
    workspace.createdBy,
    workspace.createdBy?._id,
    workspace.createdBy?.id,
    workspace.createdBy?.userId,
    workspace.creator,
    workspace.creator?._id,
    workspace.creator?.id,
    workspace.creator?.userId,
  ];
  return rawValues.map(getId).filter(Boolean);
}

function getPossibleOwnerEmails(workspace = {}) {
  const rawValues = [
    workspace.ownerEmail,
    workspace.owner?.email,
    workspace.owner?.mail,
    workspace.adminEmail,
    workspace.admin?.email,
    workspace.admin?.mail,
    workspace.createdByEmail,
    workspace.createdBy?.email,
    workspace.createdBy?.mail,
    workspace.creatorEmail,
    workspace.creator?.email,
    workspace.creator?.mail,
  ];
  return rawValues.map(normalizeEmail).filter(Boolean);
}

function isOwnerMember(member = {}, ownerIds = [], ownerEmails = []) {
  const user = getMemberUser(member);
  const memberIds = [
    member.id,
    member._id,
    member.userId,
    member.memberId,
    member.accountId,
    user?.id,
    user?._id,
    user?.userId,
  ].map(getId).filter(Boolean);
  const memberEmails = [
    member.email,
    member.mail,
    user?.email,
    user?.mail,
  ].map(normalizeEmail).filter(Boolean);

  return memberIds.some((id) => ownerIds.includes(id)) || memberEmails.some((email) => ownerEmails.includes(email));
}

function buildOwnerInfoFromMember(member = {}) {
  const user = getMemberUser(member);
  return {
    name: getUserName(user) || getUserName(member) || getUserEmail(user) || getUserEmail(member) || "Workspace owner",
    email: getUserEmail(user) || getUserEmail(member) || "N/A",
  };
}

function getWorkspaceOwnerInfo(workspace = {}, members = [], currentUser = {}, workspaceRole = "member") {
  const ownerIds = getPossibleOwnerIds(workspace);
  const ownerEmails = getPossibleOwnerEmails(workspace);
  const directName = getUserName(workspace.owner) || getUserName(workspace.admin) || getUserName(workspace.createdBy) || getUserName(workspace.creator) || workspace.ownerName || workspace.adminName || workspace.createdByName || workspace.creatorName;
  const directEmail = ownerEmails[0] || "";

  if (directName || directEmail) {
    return {
      name: directName || directEmail || "Workspace owner",
      email: directEmail || "N/A",
    };
  }

  const allMembers = [
    ...(Array.isArray(workspace.members) ? workspace.members : []),
    ...(Array.isArray(members) ? members : []),
  ];

  const ownerMember = allMembers.find((member) => isOwnerMember(member, ownerIds, ownerEmails));
  if (ownerMember) return buildOwnerInfoFromMember(ownerMember);

  const adminMember = allMembers.find((member = {}) => {
    const role = String(member.role || member.workspaceRole || member.memberRole || member.membership?.role || "").toLowerCase();
    return ["admin", "owner", "workspace_admin", "administrator"].includes(role);
  });
  if (adminMember) return buildOwnerInfoFromMember(adminMember);

  if (["admin", "owner", "workspace_admin", "administrator"].includes(String(workspaceRole).toLowerCase())) {
    return {
      name: currentUser.fullName || currentUser.name || currentUser.username || currentUser.email || "Current user",
      email: currentUser.email || "N/A",
    };
  }

  return { name: "Workspace owner", email: "N/A" };
}

function InfoCard({ icon, label, value, color, theme, isDarkMode }) {
  return (
    <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.infoCard, { borderColor: theme.cardBorder }]}>
      <View style={[styles.iconBox, { backgroundColor: `${color}18` }]}>
        <MaterialCommunityIcons name={icon} size={28} color={color} />
      </View>
      <Text style={[styles.infoValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.infoLabel, { color: theme.subText }]}>{label}</Text>
    </LinearGradient>
  );
}

export default function MainWorkspaceScreen({ route, navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const currentUser = useSelector(selectCurrentUser) || {};
  const selectedWorkspaceId = useSelector(selectSelectedWorkspaceId);
  const projects = useSelector(selectProjects);
  const tasks = useSelector(selectTasks);
  const workspaces = useSelector(selectWorkspaces);
  const [workspace, setWorkspace] = React.useState(null);
  const [members, setMembers] = React.useState([]);
  const [refreshing, setRefreshing] = React.useState(false);
  const [inviteText, setInviteText] = React.useState("");
  const [inviting, setInviting] = React.useState(false);
  const inviteInputRef = React.useRef(null);
  const scrollViewRef = React.useRef(null);

  const workspaceId = route?.params?.workspaceId || selectedWorkspaceId || currentUser.workspaceId || currentUser.workspace?._id || currentUser.workspace?.id;

  React.useEffect(() => {
    if (workspaceId) dispatch(setSelectedWorkspace(workspaceId));
  }, [dispatch, workspaceId]);

  const loadWorkspace = React.useCallback(async () => {
    if (!workspaceId) return;
    try {
      setRefreshing(true);
      try {
        const data = await apiRequest(`/api/iam/workspaces/${workspaceId}`);
        setWorkspace(data?.workspace || data || null);
      } catch (e) {
        setWorkspace(currentUser.workspace || null);
      }
      try {
        const memberData = await apiRequest(`/api/iam/workspaces/${workspaceId}/members`);
        const list = Array.isArray(memberData) ? memberData : memberData?.members || memberData?.items || memberData?.users || memberData?.data || [];
        setMembers(list);
      } catch (e) {
        setMembers([]);
      }
    } finally {
      setRefreshing(false);
    }
  }, [workspaceId, currentUser.workspace]);

  React.useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const workspaceFromStore = (Array.isArray(workspaces) ? workspaces : []).find(
    (item = {}) => String(item.id || item._id || item.workspaceId) === String(workspaceId)
  );
  const activeWorkspace = workspace || workspaceFromStore || currentUser.workspace || {};
  const workspaceName = activeWorkspace?.name || currentUser.workspaceName || "Main Workspace";
  const workspaceSlug = activeWorkspace?.slug || currentUser.workspaceSlug || "workspace";
  const workspaceRole = getWorkspaceRoleForUser(activeWorkspace, currentUser);
  const canInviteMembers = ["admin", "owner", "workspace_admin", "administrator"].includes(String(workspaceRole).toLowerCase());
  const ownerInfo = getWorkspaceOwnerInfo(activeWorkspace, members, currentUser, workspaceRole);
  const workspaceMemberCount = React.useMemo(() => {
    const sourceMembers = Array.isArray(members) && members.length > 0
      ? members
      : Array.isArray(activeWorkspace?.members)
        ? activeWorkspace.members
        : Array.isArray(currentUser.workspace?.members)
          ? currentUser.workspace.members
          : [];

    const ids = new Set();
    sourceMembers.forEach((member = {}) => {
      const rawUser = member.user || member.account || member.profile || member;
      const key = getId(member.userId || member.memberId || rawUser.id || rawUser._id || rawUser.userId || member.email || rawUser.email);
      if (key) ids.add(key);
    });

    const currentUserKey = getId(currentUser.id || currentUser._id || currentUser.userId || currentUser.email);
    if (currentUserKey) ids.add(currentUserKey);

    return ids.size || sourceMembers.length || 1;
  }, [members, activeWorkspace?.members, currentUser]);
  const workspaceProjects = workspaceId
    ? projects.filter((project) => String(project.workspaceId || project.workspace?.id || project.workspace?._id || "") === String(workspaceId))
    : projects;
  const workspaceProjectIds = workspaceProjects.map((project) => String(project.id));
  const workspaceTasks = workspaceId
    ? tasks.filter((task) => workspaceProjectIds.includes(String(task.projectId)) || String(task.workspaceId || "") === String(workspaceId))
    : tasks;
  const doneTasks = workspaceTasks.filter((task) => task.status === "Done").length;

  const handleInvite = async () => {
    if (!canInviteMembers) {
      Alert.alert("Không có quyền", "Chỉ workspace admin mới được mời thành viên.");
      return;
    }
    if (!inviteText.trim()) {
      Alert.alert("Thiếu thông tin", "Nhập tên hoặc email người dùng cần mời.");
      return;
    }
    if (!workspaceId) {
      Alert.alert("Chưa chọn workspace", "Vui lòng chọn workspace trước.");
      return;
    }
    try {
      setInviting(true);
      await dispatch(inviteWorkspaceMemberThunk({ workspaceId, keyword: inviteText.trim(), role: "member" })).unwrap();
      setInviteText("");
      await loadWorkspace();
      Alert.alert("Thành công", "Đã mời thành viên vào workspace.");
    } catch (error) {
      Alert.alert("Không mời được member", error.message || "API mời workspace member thất bại");
    } finally {
      setInviting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
    <ScrollView
      ref={scrollViewRef}
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadWorkspace} />}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
    >
      <LinearGradient colors={isDarkMode ? theme.headerCard : ["#ECFEFF", "#EFF6FF", "#F8FAFC"]} style={[styles.headerCard, { borderColor: theme.cardBorder }]}>
        <View style={styles.headerIcon}>
          <MaterialCommunityIcons name="office-building-cog" size={48} color={TEAL} />
        </View>
        <Text style={[styles.title, { color: theme.text }]}>{workspaceName}</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>@{workspaceSlug}</Text>
        <View style={styles.roleChip}>
          <MaterialCommunityIcons name="shield-account" size={18} color={TEAL} />
          <Text style={styles.roleText}>{workspaceRole}</Text>
        </View>
      </LinearGradient>

      <View style={styles.grid}>
        <InfoCard icon="account-group" label="Members" value={workspaceMemberCount} color={TEAL} theme={theme} isDarkMode={isDarkMode} />
        <InfoCard icon="folder-multiple" label="Projects" value={workspaceProjects.length} color={BLUE} theme={theme} isDarkMode={isDarkMode} />
        <InfoCard icon="clipboard-check" label="Tasks" value={workspaceTasks.length} color={ORANGE} theme={theme} isDarkMode={isDarkMode} />
        <InfoCard icon="check-circle" label="Done" value={doneTasks} color={GREEN} theme={theme} isDarkMode={isDarkMode} />
      </View>

      <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.detailCard, { borderColor: theme.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Workspace information</Text>
        <View style={styles.row}><Text style={[styles.key, { color: theme.subText }]}>Owner/Admin</Text><Text style={[styles.value, { color: theme.text }]}>{ownerInfo.name}</Text></View>
        <View style={styles.row}><Text style={[styles.key, { color: theme.subText }]}>Email</Text><Text style={[styles.value, { color: theme.text }]}>{ownerInfo.email}</Text></View>
      </LinearGradient>


      <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.detailCard, { borderColor: theme.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Invite workspace member</Text>
        <Text style={[styles.helpText, { color: theme.subText }]}>Nhập tên hoặc email. Người được mời chỉ làm việc trong workspace này.</Text>
        <TextInput
          ref={inviteInputRef}
          label="Name or email"
          value={inviteText}
          onChangeText={setInviteText}
          disabled={!canInviteMembers}
          mode="outlined"
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={TEAL}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          blurOnSubmit={false}
          onFocus={() => {
            setTimeout(() => scrollViewRef.current?.scrollToEnd?.({ animated: true }), 250);
          }}
          onSubmitEditing={Keyboard.dismiss}
          onPressIn={() => inviteInputRef.current?.focus?.()}
          left={<TextInput.Icon icon="account-plus-outline" onPress={() => inviteInputRef.current?.focus?.()} />}
        />
        <Button mode="contained" buttonColor={TEAL} textColor="#FFFFFF" icon="send" loading={inviting} disabled={inviting || !canInviteMembers} style={styles.button} contentStyle={styles.buttonContent} onPress={handleInvite}>
          Invite Member
        </Button>
      </LinearGradient>
      <Button mode="contained" buttonColor={BLUE} textColor="#FFFFFF" icon="account-group" style={styles.button} contentStyle={styles.buttonContent} onPress={() => navigation.navigate("WorkspaceMembers", { workspaceId, workspaceName, workspaceRole })}>
        View Workspace Members
      </Button>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: { padding: 18, paddingBottom: 180 },
  headerCard: { borderRadius: 30, padding: 24, alignItems: "center", borderWidth: 1, marginBottom: 18 },
  headerIcon: { width: 92, height: 92, borderRadius: 46, backgroundColor: "rgba(14,165,168,0.14)", alignItems: "center", justifyContent: "center" },
  title: { fontSize: 30, fontWeight: "900", marginTop: 14, textAlign: "center" },
  subtitle: { marginTop: 4, fontWeight: "800" },
  roleChip: { marginTop: 12, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: "rgba(14,165,168,0.14)" },
  roleText: { marginLeft: 6, color: TEAL, fontWeight: "900" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 18 },
  infoCard: { width: "48%", borderRadius: 24, padding: 16, alignItems: "center", borderWidth: 1 },
  iconBox: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center" },
  infoValue: { fontSize: 28, fontWeight: "900", marginTop: 8 },
  infoLabel: { fontWeight: "800" },
  detailCard: { borderRadius: 24, padding: 18, borderWidth: 1, marginBottom: 16 },
  sectionTitle: { fontSize: 21, fontWeight: "900", marginBottom: 12 },
  row: { marginBottom: 12 },
  key: { fontWeight: "800", marginBottom: 3 },
  value: { fontWeight: "900" },
  input: { marginTop: 10, marginBottom: 12 },
  helpText: { fontWeight: "700", lineHeight: 21 },
  button: { borderRadius: 18 },
  buttonContent: { paddingVertical: 8 },
});
