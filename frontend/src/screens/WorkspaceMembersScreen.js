import React from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Avatar, Button, Dialog, Portal, Searchbar, Text } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { apiRequest } from "../redux-thunk/api/client";
import {
  changeWorkspaceMemberRoleThunk,
  fetchWorkspaces,
  removeWorkspaceMemberThunk,
  selectCurrentUser,
  selectProjects,
  selectWorkspaces,
} from "../redux-thunk";

const TEAL = "#0EA5A8";
const BLUE = "#2563EB";
const ORANGE = "#F97316";
const RED = "#DC2626";
const ROLE_OPTIONS = ["admin", "manager", "member"];

function getMemberId(member) {
  const userId = member?.userId;
  if (userId && typeof userId === "object") return userId._id || userId.id || userId.userId || "";
  return userId || member?.user?.id || member?.user?._id || member?.account?.id || member?.account?._id || member?.id || member?._id || "";
}

function getName(member) {
  const user = member?.userId && typeof member.userId === "object" ? member.userId : member?.user || member?.account || {};
  return member?.fullName || member?.name || user.fullName || user.name || member?.account?.fullName || member?.account?.name || member?.email || user.email || "Unknown user";
}

function getEmail(member) {
  const user = member?.userId && typeof member.userId === "object" ? member.userId : member?.user || member?.account || {};
  return member?.email || user.email || member?.account?.email || "No email";
}

function initialsOf(name) {
  return String(name || "U").split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function sameId(a, b) {
  return Boolean(a && b && String(a) === String(b));
}

function getWorkspaceRoleForCurrentUser(workspace = {}, currentUser = {}) {
  const currentUserId = currentUser.id || currentUser._id || currentUser.userId;
  const currentUserEmail = String(currentUser.email || "").toLowerCase();
  const ownerId = workspace.ownerId?._id || workspace.ownerId?.id || workspace.ownerId || workspace.createdBy || workspace.adminId;
  if (currentUserId && ownerId && String(currentUserId) === String(ownerId)) return "admin";

  const workspaceMembers = Array.isArray(workspace.members) ? workspace.members : [];
  const me = workspaceMembers.find((item = {}) => {
    const rawUser = item.userId || item.user || item.account || item;
    const memberId = rawUser._id || rawUser.id || item.userId || item.id || item._id;
    const memberEmail = String(rawUser.email || item.email || "").toLowerCase();
    return (currentUserId && memberId && String(currentUserId) === String(memberId)) || (currentUserEmail && memberEmail && currentUserEmail === memberEmail);
  });

  return String(me?.role || "member").toLowerCase();
}

function normalizeMember(member, roleMap = new Map()) {
  const id = getMemberId(member);
  const roleFromWorkspace = roleMap.get(String(id));
  return {
    ...member,
    id,
    role: roleFromWorkspace || member?.workspaceRole || member?.memberRole || member?.role || "member",
  };
}

export default function WorkspaceMembersScreen({ route }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const currentUser = useSelector(selectCurrentUser) || {};
  const projects = useSelector(selectProjects);
  const workspaces = useSelector(selectWorkspaces);
  const [members, setMembers] = React.useState([]);
  const [search, setSearch] = React.useState("");
  const [refreshing, setRefreshing] = React.useState(false);
  const [roleDialogMember, setRoleDialogMember] = React.useState(null);
  const [roleSaving, setRoleSaving] = React.useState(false);

  const workspaceId = route?.params?.workspaceId || currentUser.workspaceId || currentUser.workspace?._id || currentUser.workspace?.id;
  const workspaceName = route?.params?.workspaceName || workspaces.find((item) => String(item.id) === String(workspaceId))?.name || "Workspace";
  const workspaceFromStore = workspaces.find((item) => String(item.id || item.workspaceId) === String(workspaceId));
  const [workspaceRole, setWorkspaceRole] = React.useState(route?.params?.workspaceRole || workspaceFromStore?.role || "member");
  const canManageMembers = ["admin", "owner"].includes(String(workspaceRole).toLowerCase());
  const currentUserId = currentUser.id || currentUser._id || currentUser.userId;

  const collectProjectMembers = React.useCallback(() => {
    const map = new Map();
    projects.forEach((project) => {
      (project.memberDetails || []).forEach((member) => {
        const id = getMemberId(member) || member.email || getName(member);
        map.set(String(id), { ...member, id, projectName: project.name });
      });
    });
    return Array.from(map.values());
  }, [projects]);

  const loadMembers = React.useCallback(async () => {
    try {
      setRefreshing(true);
      if (workspaceId) {
        let roleMap = new Map();
        try {
          const workspaceResponse = await apiRequest(`/api/iam/workspaces/${workspaceId}`);
          const workspaceData = workspaceResponse?.workspace || workspaceResponse || {};
          setWorkspaceRole(getWorkspaceRoleForCurrentUser(workspaceData, currentUser));
          const workspaceMembers = Array.isArray(workspaceData?.members) ? workspaceData.members : [];
          workspaceMembers.forEach((item) => {
            const id = item.userId?._id || item.userId?.id || item.userId || item.id || item._id;
            if (id) roleMap.set(String(id), item.role || "member");
          });
        } catch (error) {}

        const data = await apiRequest(`/api/iam/workspaces/${workspaceId}/members`);
        const list = Array.isArray(data) ? data : data?.members || data?.users || [];
        setMembers(list.map((item) => normalizeMember(item, roleMap)));
      } else {
        setMembers(collectProjectMembers());
      }
    } catch (error) {
      setMembers(collectProjectMembers());
    } finally {
      setRefreshing(false);
    }
  }, [workspaceId, collectProjectMembers, currentUser]);

  React.useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const normalizedMembers = members.length ? members : collectProjectMembers();
  const filteredMembers = normalizedMembers.filter((member) => {
    const text = `${getName(member)} ${getEmail(member)} ${member.role || ""}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });

  const handleRemoveMember = (member) => {
    const memberId = getMemberId(member);
    if (!memberId) return Alert.alert("Không remove được", "Không tìm thấy ID của member.");
    Alert.alert(
      "Remove member?",
      `Bạn có chắc muốn xóa ${getName(member)} khỏi workspace không?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await dispatch(removeWorkspaceMemberThunk({ workspaceId, memberId })).unwrap();
              await loadMembers();
              await dispatch(fetchWorkspaces());
              Alert.alert("Thành công", "Đã remove member khỏi workspace.");
            } catch (error) {
              Alert.alert("Không remove được", error.message || "Vui lòng thử lại.");
            }
          },
        },
      ],
    );
  };

  const handleChangeRole = async (role) => {
    const memberId = getMemberId(roleDialogMember);
    if (!workspaceId || !memberId) return;
    try {
      setRoleSaving(true);
      await dispatch(changeWorkspaceMemberRoleThunk({ workspaceId, memberId, role })).unwrap();
      setRoleDialogMember(null);
      await loadMembers();
      Alert.alert("Thành công", `Đã đổi role thành ${role}.`);
    } catch (error) {
      Alert.alert("Chưa đổi được role", error.message || "Backend hiện có thể chưa hỗ trợ endpoint đổi role trong workspace.");
    } finally {
      setRoleSaving(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadMembers} />}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient colors={isDarkMode ? theme.headerCard : ["#ECFEFF", "#EFF6FF", "#F8FAFC"]} style={[styles.headerCard, { borderColor: theme.cardBorder }]}> 
        <MaterialCommunityIcons name="account-group" size={48} color={TEAL} />
        <Text style={[styles.title, { color: theme.text }]}>Workspace Members</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>{workspaceName} • {filteredMembers.length} members</Text>
        <Text style={[styles.manageHint, { color: canManageMembers ? TEAL : theme.subText }]}>{canManageMembers ? "Bạn có quyền remove member và đổi role." : "Bạn chỉ có quyền xem danh sách member."}</Text>
      </LinearGradient>

      <Searchbar placeholder="Search member name or email" value={search} onChangeText={setSearch} style={[styles.search, { backgroundColor: theme.surface }]} inputStyle={{ color: theme.text }} iconColor={TEAL} placeholderTextColor={theme.subText} />

      {filteredMembers.length === 0 ? (
        <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.emptyCard, { borderColor: theme.cardBorder }]}> 
          <MaterialCommunityIcons name="account-search" size={44} color={ORANGE} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No members found</Text>
          <Text style={[styles.emptyText, { color: theme.subText }]}>Không tìm thấy thành viên phù hợp.</Text>
        </LinearGradient>
      ) : (
        filteredMembers.map((member, index) => {
          const name = getName(member);
          const memberId = getMemberId(member);
          const avatarUrl = member.avatarUrl || member.avatar || member.photoURL || member.image;
          const isMe = sameId(memberId, currentUserId) || getEmail(member) === currentUser.email;
          return (
            <LinearGradient key={memberId || member.email || index} colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.memberCard, { borderColor: theme.cardBorder }]}> 
              <View style={styles.memberTopRow}>
                {avatarUrl ? <Avatar.Image size={58} source={{ uri: avatarUrl }} /> : <Avatar.Text size={58} label={initialsOf(name)} style={styles.avatar} labelStyle={styles.avatarLabel} />}
                <View style={styles.memberInfo}>
                  <Text style={[styles.memberName, { color: theme.text }]}>{name}</Text>
                  <Text style={[styles.memberEmail, { color: theme.subText }]}>{getEmail(member)}</Text>
                  {member.projectName ? <Text style={styles.projectName}>Project: {member.projectName}</Text> : null}
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleText}>{member.role || "member"}</Text>
                </View>
              </View>

              {canManageMembers ? (
                <View style={styles.memberActions}>
                  <Button mode="outlined" icon="account-switch" textColor={BLUE} style={styles.memberButton} disabled={isMe || roleSaving} onPress={() => setRoleDialogMember(member)}>
                    Change Role
                  </Button>
                  <Button mode="outlined" icon="account-remove" textColor={RED} style={[styles.memberButton, { borderColor: RED }]} disabled={isMe} onPress={() => handleRemoveMember(member)}>
                    Remove
                  </Button>
                </View>
              ) : null}
            </LinearGradient>
          );
        })
      )}

      <Portal>
        <Dialog visible={Boolean(roleDialogMember)} onDismiss={() => setRoleDialogMember(null)} style={{ backgroundColor: theme.surface }}>
          <Dialog.Title>Change Role</Dialog.Title>
          <Dialog.Content>
            <Text style={{ color: theme.subText, marginBottom: 12 }}>{getName(roleDialogMember)} • current: {roleDialogMember?.role || "member"}</Text>
            {ROLE_OPTIONS.map((role) => (
              <Button
                key={role}
                mode={roleDialogMember?.role === role ? "contained" : "outlined"}
                buttonColor={roleDialogMember?.role === role ? TEAL : undefined}
                textColor={roleDialogMember?.role === role ? "#FFFFFF" : TEAL}
                style={styles.roleOption}
                disabled={roleSaving}
                loading={roleSaving && roleDialogMember?.role !== role}
                onPress={() => handleChangeRole(role)}
              >
                {role.toUpperCase()}
              </Button>
            ))}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRoleDialogMember(null)} disabled={roleSaving}>Cancel</Button>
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
  title: { fontSize: 30, fontWeight: "900", marginTop: 12, textAlign: "center" },
  subtitle: { marginTop: 6, fontWeight: "800", textAlign: "center" },
  manageHint: { marginTop: 8, fontWeight: "800", textAlign: "center" },
  search: { borderRadius: 18, marginBottom: 16, elevation: 0 },
  memberCard: { borderRadius: 22, padding: 14, borderWidth: 1, marginBottom: 12 },
  memberTopRow: { flexDirection: "row", alignItems: "center" },
  avatar: { backgroundColor: TEAL },
  avatarLabel: { fontWeight: "900" },
  memberInfo: { flex: 1, marginLeft: 12 },
  memberName: { fontSize: 17, fontWeight: "900" },
  memberEmail: { marginTop: 3, fontWeight: "700" },
  projectName: { marginTop: 3, color: BLUE, fontWeight: "800" },
  roleBadge: { backgroundColor: "rgba(14,165,168,0.14)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  roleText: { color: TEAL, fontWeight: "900", fontSize: 12 },
  memberActions: { flexDirection: "row", gap: 10, marginTop: 14 },
  memberButton: { flex: 1, borderRadius: 14, borderColor: BLUE },
  roleOption: { borderRadius: 14, marginBottom: 10 },
  emptyCard: { borderRadius: 24, padding: 24, borderWidth: 1, alignItems: "center" },
  emptyTitle: { fontSize: 20, fontWeight: "900", marginTop: 10 },
  emptyText: { textAlign: "center", marginTop: 5 },
});
