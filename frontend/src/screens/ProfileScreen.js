import React from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ScrollView,
  StyleSheet,
  View,
  TouchableOpacity,
  Alert,
} from "react-native";
import { Avatar, Text, Switch } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import {
  logoutThunk,
  selectCurrentUser,
  selectNotifications,
  selectProjects,
  selectTasks,
} from "../redux-thunk";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";
const ORANGE = "#F97316";

function StatBox({ icon, label, value, color, colors, isDarkMode }) {
  return (
    <LinearGradient colors={colors} style={styles.statBox}>
      <MaterialCommunityIcons name={icon} size={28} color={color} />

      <Text
        style={[
          styles.statValue,
          { color: isDarkMode ? "#F8FAFC" : "#0F172A" },
        ]}
      >
        {value}
      </Text>

      <Text
        style={[
          styles.statLabel,
          { color: isDarkMode ? "#CBD5E1" : "#64748B" },
        ]}
      >
        {label}
      </Text>
    </LinearGradient>
  );
}

function SettingItem({
  icon,
  title,
  subtitle,
  color,
  right,
  onPress,
  isDarkMode,
}) {
  const itemColors = isDarkMode
    ? ["#1E293B", "#0F172A"]
    : ["#FFFFFF", "#F8FAFC"];

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress}>
      <LinearGradient colors={itemColors} style={styles.settingItem}>
        <View style={[styles.settingIcon, { backgroundColor: `${color}20` }]}>
          <MaterialCommunityIcons name={icon} size={26} color={color} />
        </View>

        <View style={styles.settingTextBox}>
          <Text
            style={[
              styles.settingTitle,
              { color: isDarkMode ? "#F8FAFC" : "#0F172A" },
            ]}
          >
            {title}
          </Text>

          {subtitle ? (
            <Text
              style={[
                styles.settingSubtitle,
                { color: isDarkMode ? "#CBD5E1" : "#64748B" },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {right ? (
          <View style={styles.settingRight}>{right}</View>
        ) : (
          <MaterialCommunityIcons
            name="chevron-right"
            size={26}
            color={isDarkMode ? "#CBD5E1" : "#94A3B8"}
          />
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function ProfileScreen({ navigation }) {
  const { isDarkMode, setIsDarkMode, colors } = React.useContext(ThemeContext);
  const dispatch = useDispatch();
  const currentUser = useSelector(selectCurrentUser);
  const projects = useSelector(selectProjects);
  const tasks = useSelector(selectTasks);
  const notifications = useSelector(selectNotifications);
  const user = currentUser || { fullName: "Người dùng", name: "Người dùng", email: "", role: "member" };
  const initials = (user.fullName || user.name || "ND").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const avatarUrl = user.avatarUrl || user.avatar || user.photoURL || user.image;

  const handleLogout = async () => {
    await dispatch(logoutThunk());
    navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  };

  const completedTasks = tasks.filter((task) => task.status === "Done").length;
  const pendingTasks = tasks.filter((task) => task.status !== "Done").length;
  const unreadNotifications = notifications.filter((item) => !item.read).length;

  const profileColors = isDarkMode
    ? ["#1E293B", "#0F172A", "#111827"]
    : ["#ECFEFF", "#EFF6FF", "#F8FAFC"];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => navigation.navigate("EditProfile")}
      >
        <LinearGradient
          colors={profileColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.profileCard,
            { borderColor: isDarkMode ? "#334155" : "rgba(255,255,255,0.9)" },
          ]}
        >
        <View
          style={[
            styles.profileCircleOne,
            {
              backgroundColor: isDarkMode
                ? "rgba(14,165,168,0.18)"
                : "rgba(14,165,168,0.12)",
            },
          ]}
        />

        <View
          style={[
            styles.profileCircleTwo,
            {
              backgroundColor: isDarkMode
                ? "rgba(37,99,235,0.14)"
                : "rgba(37,99,235,0.10)",
            },
          ]}
        />

        <View style={styles.editBadge}>
          <MaterialCommunityIcons name="pencil" size={20} color="#FFFFFF" />
        </View>

        {avatarUrl ? (
          <Avatar.Image size={92} source={{ uri: avatarUrl }} style={styles.avatarImage} />
        ) : (
          <Avatar.Text
            size={92}
            label={initials || "ND"}
            style={styles.avatar}
            labelStyle={styles.avatarLabel}
          />
        )}

        <Text style={[styles.name, { color: colors.text }]}>{user.fullName || user.name}</Text>

        <Text style={[styles.email, { color: colors.subText }]}>
          {user.email}
        </Text>

        </LinearGradient>
      </TouchableOpacity>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Statistics
      </Text>

      <View style={styles.statRow}>
        <StatBox
          icon="folder-multiple"
          label="Projects"
          value={projects.length}
          color={BLUE}
          colors={isDarkMode ? ["#1E293B", "#172554"] : ["#EFF6FF", "#DBEAFE"]}
          isDarkMode={isDarkMode}
        />

        <StatBox
          icon="check-circle"
          label="Done"
          value={completedTasks}
          color={GREEN}
          colors={isDarkMode ? ["#1E293B", "#14532D"] : ["#F0FDF4", "#DCFCE7"]}
          isDarkMode={isDarkMode}
        />
      </View>

      <View style={styles.statRow}>
        <StatBox
          icon="timer-sand"
          label="Pending"
          value={pendingTasks}
          color={ORANGE}
          colors={isDarkMode ? ["#1E293B", "#431407"] : ["#FFF7ED", "#FEF3C7"]}
          isDarkMode={isDarkMode}
        />

        <StatBox
          icon="bell-ring"
          label="Unread"
          value={unreadNotifications}
          color={TEAL}
          colors={isDarkMode ? ["#1E293B", "#164E63"] : ["#ECFEFF", "#DFFBFF"]}
          isDarkMode={isDarkMode}
        />
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Settings
      </Text>

      <SettingItem
        icon="theme-light-dark"
        title="Dark Mode"
        subtitle={isDarkMode ? "Đang bật chế độ tối" : "Đang bật chế độ sáng"}
        color={isDarkMode ? "#67E8F9" : "#0F172A"}
        isDarkMode={isDarkMode}
        right={
          <Switch
            value={isDarkMode}
            onValueChange={() => setIsDarkMode(!isDarkMode)}
            style={styles.darkModeSwitch}
          />
        }
      />

      <SettingItem
        icon="account-edit"
        title="Edit Profile"
        subtitle="Cập nhật thông tin cá nhân"
        color={GREEN}
        isDarkMode={isDarkMode}
        onPress={() => navigation.navigate("EditProfile")}
      />

      <SettingItem
        icon="lock-reset"
        title="Change Password"
        subtitle="Đổi mật khẩu tài khoản"
        color={ORANGE}
        isDarkMode={isDarkMode}
        onPress={() => navigation.navigate("ChangePassword")}
      />

      <SettingItem
        icon="bell-cog"
        title="Notification Settings"
        subtitle="Cài đặt thông báo"
        color={TEAL}
        isDarkMode={isDarkMode}
        onPress={() => navigation.navigate("NotificationSettings")}
      />

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleLogout}
      >
        <LinearGradient
          colors={isDarkMode ? ["#450A0A", "#1E293B"] : ["#FEF2F2", "#FFF1F2"]}
          style={styles.logoutButton}
        >
          <MaterialCommunityIcons name="logout" size={24} color="#EF4444" />
          <Text style={styles.logoutText}>Logout</Text>
        </LinearGradient>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 18,
    paddingBottom: 38,
  },
  profileCard: {
    borderRadius: 30,
    padding: 24,
    alignItems: "center",
    marginBottom: 24,
    overflow: "hidden",
    borderWidth: 1,
  },
  profileCircleOne: {
    position: "absolute",
    right: -40,
    bottom: -40,
    width: 160,
    height: 130,
    borderRadius: 90,
  },
  profileCircleTwo: {
    position: "absolute",
    left: -40,
    top: -50,
    width: 150,
    height: 120,
    borderRadius: 80,
  },
  avatar: {
    backgroundColor: TEAL,
  },
  avatarLabel: {
    fontWeight: "900",
  },
  avatarImage: {
    backgroundColor: "#E2E8F0",
  },
  name: {
    marginTop: 16,
    fontSize: 28,
    fontWeight: "900",
  },
  email: {
    marginTop: 6,
  },
  editBadge: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: TEAL,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 12,
    marginTop: 6,
  },
  statRow: {
    flexDirection: "row",
    marginBottom: 12,
    gap: 10,
  },
  statBox: {
    flex: 1,
    borderRadius: 22,
    padding: 16,
    alignItems: "center",
  },
  statValue: {
    fontSize: 26,
    fontWeight: "900",
    marginTop: 6,
  },
  statLabel: {
    fontWeight: "800",
  },
  settingItem: {
    borderRadius: 22,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  settingIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  settingTextBox: {
    flex: 1,
    marginLeft: 14,
    paddingRight: 10,
  },
  settingRight: {
    width: 58,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  darkModeSwitch: {
    transform: [{ scaleX: 0.86 }, { scaleY: 0.86 }],
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: "900",
  },
  settingSubtitle: {
    marginTop: 3,
  },
  logoutButton: {
    marginTop: 10,
    borderRadius: 22,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: {
    color: "#EF4444",
    fontWeight: "900",
    fontSize: 16,
    marginLeft: 8,
  },
});
