import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { ScrollView, StyleSheet, View, Alert, Pressable, Platform } from "react-native";
import { Text, TextInput, Button, SegmentedButtons, Menu, ActivityIndicator, Chip } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { createProjectThunk, inviteExistingMemberThunk, fetchProjects, fetchWorkspaces, selectWorkspaces, selectWorkspacesLoading, selectSelectedWorkspaceId, selectCurrentUser, setSelectedWorkspace } from "../redux-thunk";
import { apiRequest } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const CYAN = "#06B6D4";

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

function normalizeSearchText(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function getMemberId(member = {}) {
  const user = member.user || member.account || member.profile || member;
  const userId = member.userId;
  if (userId && typeof userId === "object") return userId._id || userId.id || userId.userId;
  return user.id || user._id || user.userId || user.memberId || userId || member.id || member._id || member.memberId;
}

function getMemberEmail(member = {}) {
  const user = member.userId && typeof member.userId === "object"
    ? member.userId
    : member.user || member.account || member.profile || member;
  return user.email || member.email || "";
}

function getMemberName(member = {}) {
  const user = member.userId && typeof member.userId === "object"
    ? member.userId
    : member.user || member.account || member.profile || member;
  const name = user.fullName || user.name || user.displayName || member.fullName || member.name || member.displayName || "";
  return name || getMemberEmail(member) || "Unknown user";
}

function normalizeMember(member = {}) {
  const id = getMemberId(member);
  const email = getMemberEmail(member);
  const fullName = getMemberName(member);
  return {
    ...member,
    id,
    userId: member.userId || id,
    fullName,
    name: member.name || fullName,
    email,
  };
}

function isWorkspaceAdmin(workspace = {}, currentUser = {}) {
  let rawRole = workspace.role || workspace.memberRole || workspace.myRole || workspace.userRole || workspace.permission || "";
  if (typeof rawRole === "object") {
    rawRole = rawRole.name || rawRole.role || rawRole.value || "";
  }
  const role = String(rawRole).toLowerCase();

  if (["admin", "owner", "manager", "workspace_admin", "workspace_manager", "administrator"].includes(role) || workspace.isOwner === true || workspace.isAdmin === true) {
    return true;
  }

  if (currentUser) {
    const currentUserId = String(currentUser.id || currentUser._id || currentUser.userId || "").toLowerCase();
    const currentUserEmail = String(currentUser.email || "").toLowerCase();
    
    if (currentUserId || currentUserEmail) {
      const ownerId = String(workspace.createdBy || workspace.ownerId || workspace.adminId || "").toLowerCase();
      if (currentUserId && ownerId === currentUserId) return true;
      
      const members = Array.isArray(workspace.members) ? workspace.members : Array.isArray(workspace.memberDetails) ? workspace.memberDetails : [];
      const me = members.find(m => {
        const u = m.user || m.account || m;
        const uId = String(u.id || u._id || u.userId || m.userId || "").toLowerCase();
        const uEmail = String(u.email || m.email || "").toLowerCase();
        return (uId && uId === currentUserId) || (uEmail && uEmail === currentUserEmail);
      });
      
      if (me) {
        let myRole = me.role || me.memberRole || "";
        if (typeof myRole === "object") myRole = myRole.name || myRole.role || myRole.value || "";
        if (["admin", "owner", "manager", "workspace_admin", "workspace_manager", "administrator"].includes(String(myRole).toLowerCase())) {
          return true;
        }
      }
    }
  }

  return false;
}

function getWorkspaceName(workspace = {}) {
  return workspace.name || workspace.title || workspace.workspaceName || "Untitled Workspace";
}

function getWorkspaceId(workspace = {}) {
  return workspace.id || workspace._id || workspace.workspaceId;
}

function WorkspacePicker({ workspaces, selectedWorkspaceId, onSelect, loading, theme, activeColor }) {
  const [visible, setVisible] = React.useState(false);
  const selectedWorkspace = workspaces.find((item) => String(getWorkspaceId(item)) === String(selectedWorkspaceId));
  const selectedName = selectedWorkspace ? getWorkspaceName(selectedWorkspace) : "";

  return (
    <View style={styles.workspacePickerWrap}>
      <Menu
        visible={visible}
        onDismiss={() => setVisible(false)}
        contentStyle={[styles.workspaceMenu, { backgroundColor: theme.surface }]}
        anchor={
          <Pressable onPress={() => setVisible(true)} disabled={loading}>
            <TextInput
              label="Workspace admin/manager *"
              value={selectedName}
              placeholder={loading ? "Đang tải workspace..." : "Chọn workspace bạn đang là admin/manager"}
              mode="outlined"
              editable={false}
              pointerEvents="none"
              style={[styles.input, { backgroundColor: theme.surface }]}
              textColor={theme.text}
              outlineColor={theme.border}
              activeOutlineColor={activeColor}
              left={<TextInput.Icon icon="view-grid-outline" />}
              right={
                loading ? (
                  <TextInput.Icon icon={() => <ActivityIndicator size={18} color={activeColor} />} />
                ) : (
                  <TextInput.Icon icon="chevron-down" />
                )
              }
            />
          </Pressable>
        }
      >
        {workspaces.length === 0 ? (
          <Menu.Item title={loading ? "Đang tải workspace..." : "Bạn chưa là admin/manager workspace nào"} disabled titleStyle={{ color: theme.subText }} />
        ) : (
          workspaces.map((item) => {
            const id = getWorkspaceId(item);
            const isSelected = String(id) === String(selectedWorkspaceId);
            return (
              <Menu.Item
                key={id || getWorkspaceName(item)}
                onPress={() => {
                  onSelect(id);
                  setVisible(false);
                }}
                title={`${isSelected ? "✓ " : ""}${getWorkspaceName(item)}`}
                leadingIcon={isSelected ? "check-circle-outline" : "view-grid-outline"}
                titleStyle={{ color: theme.text, fontWeight: isSelected ? "900" : "600" }}
              />
            );
          })
        )}
      </Menu>
    </View>
  );
}

function CalendarPicker({ value, onChange, theme, activeColor, placeholder = "Chọn deadline" }) {
  const [showPicker, setShowPicker] = React.useState(false);

  const handleChange = (event, selectedDate) => {
    if (Platform.OS !== "ios") setShowPicker(false);
    if (event?.type === "dismissed") return;
    if (selectedDate) onChange(selectedDate);
  };

  return (
    <View style={styles.calendarWrap}>
      <Pressable onPress={() => setShowPicker(true)}>
        <TextInput
          label="Deadline *"
          value={formatDate(value)}
          placeholder={placeholder}
          mode="outlined"
          editable={false}
          pointerEvents="none"
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={activeColor}
          left={<TextInput.Icon icon="calendar-month-outline" />}
          right={<TextInput.Icon icon="chevron-down" />}
        />
      </Pressable>

      {showPicker && (
        <DateTimePicker
          value={value || new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "calendar"}
          minimumDate={new Date()}
          maximumDate={new Date(2100, 11, 31)}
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

function WorkspaceMemberSelector({ members, selectedIds, onToggle, keyword, onKeywordChange, loading, theme, activeColor }) {
  const selectedSet = new Set(selectedIds.map(String));
  const search = normalizeSearchText(keyword);
  const filteredMembers = members
    .filter((member) => {
      if (!search) return true;
      return normalizeSearchText(getMemberName(member)).includes(search) || normalizeSearchText(getMemberEmail(member)).includes(search);
    })
    .slice(0, 20);

  return (
    <View style={styles.memberSelector}>
      <Text style={[styles.label, { color: theme.text }]}>Project Members</Text>
      <TextInput
        label="Chọn member trong workspace"
        placeholder="Gõ tên hoặc email để tìm"
        value={keyword}
        onChangeText={onKeywordChange}
        mode="outlined"
        style={[styles.input, { backgroundColor: theme.surface }]}
        textColor={theme.text}
        outlineColor={theme.border}
        activeOutlineColor={activeColor}
        left={<TextInput.Icon icon="account-search-outline" />}
        right={loading ? <TextInput.Icon icon={() => <ActivityIndicator size={18} color={activeColor} />} /> : null}
      />

      {selectedIds.length > 0 && (
        <View style={styles.selectedChips}>
          {members
            .filter((member) => selectedSet.has(String(getMemberId(member))))
            .map((member) => (
              <Chip
                key={getMemberId(member)}
                mode="outlined"
                compact
                onClose={() => onToggle(member)}
                style={styles.memberChip}
                textStyle={{ color: theme.text, fontWeight: "700" }}
              >
                {getMemberName(member)}
              </Chip>
            ))}
        </View>
      )}

      <View style={[styles.memberList, { borderColor: theme.border, backgroundColor: theme.surface }]}>
        {loading ? (
          <View style={styles.emptyMembers}>
            <ActivityIndicator size={22} color={activeColor} />
            <Text style={[styles.emptyMemberText, { color: theme.subText }]}>Đang tải member workspace...</Text>
          </View>
        ) : filteredMembers.length === 0 ? (
          <Text style={[styles.emptyMemberText, { color: theme.subText }]}>Workspace này chưa có member hoặc không tìm thấy người phù hợp.</Text>
        ) : (
          filteredMembers.map((member) => {
            const id = getMemberId(member);
            const checked = selectedSet.has(String(id));
            return (
              <Pressable
                key={id || getMemberEmail(member)}
                onPress={() => onToggle(member)}
                style={[styles.memberRow, checked && { backgroundColor: theme.softWhite }]}
              >
                <View style={[styles.memberAvatar, { backgroundColor: checked ? "rgba(37,99,235,0.14)" : "rgba(14,165,168,0.12)" }]}>
                  <MaterialCommunityIcons name={checked ? "check" : "account-outline"} size={22} color={checked ? BLUE : TEAL} />
                </View>
                <View style={styles.memberInfo}>
                  <Text style={[styles.memberName, { color: theme.text }]}>{getMemberName(member)}</Text>
                  {!!getMemberEmail(member) && <Text style={[styles.memberEmail, { color: theme.subText }]}>{getMemberEmail(member)}</Text>}
                </View>
                <MaterialCommunityIcons
                  name={checked ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"}
                  size={24}
                  color={checked ? BLUE : theme.subText}
                />
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

export default function CreateProjectScreen({ route, navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const selectedWorkspaceId = useSelector(selectSelectedWorkspaceId);
  const currentUser = useSelector(selectCurrentUser);
  const workspaces = useSelector(selectWorkspaces);
  const workspacesLoading = useSelector(selectWorkspacesLoading);
  const adminWorkspaces = workspaces.filter(w => isWorkspaceAdmin(w, currentUser));
  const initialWorkspaceId = route?.params?.workspaceId || selectedWorkspaceId || "";
  const [workspaceId, setWorkspaceId] = React.useState(initialWorkspaceId);

  React.useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  React.useEffect(() => {
    if (workspaceId) dispatch(setSelectedWorkspace(workspaceId));
  }, [dispatch, workspaceId]);

  React.useEffect(() => {
    const canCreateHere = adminWorkspaces.some((item) => String(getWorkspaceId(item)) === String(workspaceId));
    if ((!workspaceId || !canCreateHere) && adminWorkspaces.length) {
      const nextWorkspaceId = getWorkspaceId(adminWorkspaces[0]);
      setWorkspaceId(nextWorkspaceId);
      dispatch(setSelectedWorkspace(nextWorkspaceId));
    }
  }, [dispatch, workspaceId, adminWorkspaces]);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [deadlineDate, setDeadlineDate] = React.useState(null);
  const [workspaceMembers, setWorkspaceMembers] = React.useState([]);
  const [loadingMembers, setLoadingMembers] = React.useState(false);
  const [memberKeyword, setMemberKeyword] = React.useState("");
  const [selectedMemberIds, setSelectedMemberIds] = React.useState([]);
  const [status, setStatus] = React.useState("Planning");

  const selectedWorkspace = adminWorkspaces.find((item) => String(getWorkspaceId(item)) === String(workspaceId));

  const loadWorkspaceMembers = React.useCallback(async () => {
    if (!workspaceId) {
      setWorkspaceMembers([]);
      return;
    }

    try {
      setLoadingMembers(true);
      let list = [];
      try {
        const data = await apiRequest(`/api/iam/workspaces/${workspaceId}/members`);
        list = Array.isArray(data) ? data : data?.members || data?.items || data?.data || [];
      } catch (error) {
        list = Array.isArray(selectedWorkspace?.members) ? selectedWorkspace.members : [];
      }

      const memberMap = {};
      list.map(normalizeMember).forEach((member) => {
        if (member.id) memberMap[String(member.id)] = member;
      });

      if (currentUser?.id || currentUser?._id || currentUser?.userId) {
        const me = normalizeMember({
          id: currentUser.id || currentUser._id || currentUser.userId,
          fullName: currentUser.fullName || currentUser.name || currentUser.email || "Me",
          email: currentUser.email || "",
        });
        if (me.id) memberMap[String(me.id)] = { ...me, role: "admin" };
      }

      const normalized = Object.values(memberMap).filter((member) => member.id);
      setWorkspaceMembers(normalized);
      setSelectedMemberIds((prev) => prev.filter((id) => normalized.some((member) => String(member.id) === String(id))));
    } finally {
      setLoadingMembers(false);
    }
  }, [workspaceId, selectedWorkspace, currentUser]);

  React.useEffect(() => {
    loadWorkspaceMembers();
  }, [loadWorkspaceMembers]);

  const toggleMember = (member) => {
    const id = getMemberId(member);
    if (!id) return;
    setSelectedMemberIds((prev) =>
      prev.some((item) => String(item) === String(id))
        ? prev.filter((item) => String(item) !== String(id))
        : [...prev, id],
    );
  };

  const handleCreate = async () => {
    if (!name.trim() || !description.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập tên và mô tả project.");
      return;
    }

    if (!deadlineDate) {
      Alert.alert("Thiếu deadline", "Vui lòng chọn ngày kết thúc project.");
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDeadline = new Date(deadlineDate);
    selectedDeadline.setHours(0, 0, 0, 0);
    if (selectedDeadline < today) {
      Alert.alert("Ngày không hợp lệ", "Deadline không được nhỏ hơn hôm nay.");
      return;
    }

    const canCreateHere = adminWorkspaces.some((item) => String(getWorkspaceId(item)) === String(workspaceId));
    if (!workspaceId || !canCreateHere) {
      Alert.alert("Không có quyền", "Bạn chỉ được tạo project trong workspace mà bạn đang là admin hoặc manager.");
      return;
    }

    const dueDate = toIsoDate(deadlineDate);

    try {
      const selectedMembers = workspaceMembers.filter((member) =>
        selectedMemberIds.some((id) => String(id) === String(getMemberId(member))),
      );

      const createdProject = await dispatch(createProjectThunk({
        name: name.trim(),
        description: description.trim(),
        visibility: "private",
        dueDate,
        status,
        workspaceId,
        ownerName: currentUser?.fullName || currentUser?.name || currentUser?.email || '',
        ownerFullName: currentUser?.fullName || currentUser?.name || currentUser?.email || '',
        ownerEmail: currentUser?.email || '',
      })).unwrap();

      const projectId = createdProject?.id || createdProject?._id || createdProject?.projectId;
      if (projectId && selectedMembers.length) {
        await Promise.allSettled(
          selectedMembers.map((member) =>
            dispatch(inviteExistingMemberThunk({
              projectId,
              workspaceId,
              userId: getMemberId(member),
              fullName: getMemberName(member),
              email: getMemberEmail(member),
            })).unwrap(),
          ),
        );
      }

      await dispatch(fetchProjects());

      Alert.alert("Thành công", "Project đã được lưu vào MongoDB.", [
        {
          text: "OK",
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.log("Create project error:", error);
      Alert.alert("Không tạo được project", error.message || "API tạo project thất bại");
    }
  };

  return (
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
        <View style={styles.headerCircleOne} />
        <View style={styles.headerCircleTwo} />

        <View>
          <Text style={[styles.title, { color: theme.text }]}>
            Create Project
          </Text>

          <Text style={[styles.subtitle, { color: theme.subText }]}>
            Tạo project mới trong workspace bạn đang là admin/manager
          </Text>
        </View>

        <View style={[styles.headerIcon, { backgroundColor: theme.softWhite }]}>
          <MaterialCommunityIcons name="folder-plus" size={42} color={BLUE} />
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
          Project Information
        </Text>

        <WorkspacePicker
          workspaces={adminWorkspaces}
          selectedWorkspaceId={workspaceId}
          onSelect={(id) => { setWorkspaceId(id); dispatch(setSelectedWorkspace(id)); setSelectedMemberIds([]); setMemberKeyword(""); }}
          loading={workspacesLoading}
          theme={theme}
          activeColor={BLUE}
        />

        <TextInput
          label="Project name *"
          value={name}
          onChangeText={setName}
          mode="outlined"
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={BLUE}
          left={<TextInput.Icon icon="briefcase-outline" />}
        />

        <TextInput
          label="Description *"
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

        <Text style={[styles.label, { color: theme.text }]}>Deadline *</Text>
        <CalendarPicker
          value={deadlineDate}
          onChange={setDeadlineDate}
          theme={theme}
          activeColor={TEAL}
          placeholder="Bấm để chọn ngày/tháng/năm"
        />

        <WorkspaceMemberSelector
          members={workspaceMembers}
          selectedIds={selectedMemberIds}
          onToggle={toggleMember}
          keyword={memberKeyword}
          onKeywordChange={setMemberKeyword}
          loading={loadingMembers}
          theme={theme}
          activeColor={BLUE}
        />

        <Text style={[styles.label, { color: theme.text }]}>
          Project Status
        </Text>

        <SegmentedButtons
          value={status}
          onValueChange={setStatus}
          buttons={[
            { value: "Planning", label: "Planning" },
            { value: "In Progress", label: "Doing" },
            { value: "Review", label: "Review" },
          ]}
          style={styles.segment}
        />

        <LinearGradient
          colors={isDarkMode ? theme.tealCard : ["#F0FDFA", "#CCFBF1"]}
          style={styles.previewBox}
        >
          <View style={styles.previewIcon}>
            <MaterialCommunityIcons
              name="rocket-launch"
              size={30}
              color={TEAL}
            />
          </View>

          <View style={styles.previewTextBox}>
            <Text style={[styles.previewTitle, { color: theme.text }]}>
              {name.trim() || "Project Preview"}
            </Text>

            <Text style={[styles.previewSubtitle, { color: theme.subText }]}>
              {description.trim() || "Mô tả project sẽ hiển thị ở đây."}
            </Text>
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
          Create Project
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
  input: {
    marginBottom: 14,
  },
  workspacePickerWrap: {
    marginBottom: 0,
  },
  workspaceMenu: {
    borderRadius: 14,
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
    backgroundColor: "rgba(14,165,168,0.14)",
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
    lineHeight: 20,
  },

  memberSelector: {
    marginBottom: 14,
  },
  selectedChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: -4,
    marginBottom: 10,
  },
  memberChip: {
    marginRight: 6,
    marginBottom: 6,
  },
  memberList: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
    marginTop: -4,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(100,116,139,0.22)",
  },
  memberAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 15,
    fontWeight: "900",
  },
  memberEmail: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: "600",
  },
  emptyMembers: {
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  emptyMemberText: {
    padding: 16,
    textAlign: "center",
    fontWeight: "600",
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
