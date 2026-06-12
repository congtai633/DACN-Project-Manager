import React from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { fetchActivities, selectActivities } from "../redux-thunk";

const BLUE = "#2563EB";
const GREEN = "#16A34A";
const ORANGE = "#F97316";
const RED = "#EF4444";
const TEAL = "#0EA5A8";

function getActivityIcon(action) {
  const value = String(action || "").toLowerCase();
  if (value.includes("create")) return { name: "plus-circle", color: GREEN };
  if (value.includes("delete") || value.includes("remove")) return { name: "delete-circle", color: RED };
  if (value.includes("comment")) return { name: "comment-text", color: BLUE };
  if (value.includes("upload") || value.includes("attachment")) return { name: "paperclip", color: TEAL };
  if (value.includes("status") || value.includes("update")) return { name: "pencil-circle", color: ORANGE };
  return { name: "history", color: BLUE };
}

function formatTime(value) {
  if (!value) return "Just now";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function ActivityItem({ item, theme }) {
  const icon = getActivityIcon(item.action);
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineLeft}>
        <View style={[styles.iconCircle, { backgroundColor: `${icon.color}18` }]}>
          <MaterialCommunityIcons name={icon.name} size={22} color={icon.color} />
        </View>
        <View style={[styles.timelineLine, { backgroundColor: theme.border }]} />
      </View>

      <View style={[styles.activityCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.activityHeader}>
          <Text style={[styles.actor, { color: theme.text }]} numberOfLines={1}>{item.actorName}</Text>
          <Text style={[styles.time, { color: theme.subText }]}>{formatTime(item.createdAt)}</Text>
        </View>
        <Text style={[styles.message, { color: theme.text }]}>{item.message}</Text>
        {item.targetName ? (
          <View style={[styles.chip, { backgroundColor: theme.surface2 }]}>
            <Text style={[styles.chipText, { color: theme.subText }]}>
              {item.targetType ? `${item.targetType}: ` : ""}{item.targetName}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function ActivityLogScreen({ route }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const activitiesState = useSelector(selectActivities);
  const params = route?.params || {};

  React.useEffect(() => {
    dispatch(fetchActivities(params));
  }, [dispatch, params.projectId, params.workspaceId]);

  const items = activitiesState.items || [];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={activitiesState.loading} onRefresh={() => dispatch(fetchActivities(params))} />
      }
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Activity Log</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Theo dõi lịch sử thay đổi trong hệ thống</Text>
      </View>

      {activitiesState.loading && !items.length ? <ActivityIndicator style={{ marginVertical: 22 }} /> : null}

      {activitiesState.error ? (
        <View style={[styles.errorBox, { backgroundColor: "#FEF2F2", borderColor: "#FCA5A5" }]}>
          <Text style={styles.errorText}>{activitiesState.error}</Text>
          <Button onPress={() => dispatch(fetchActivities(params))}>Retry</Button>
        </View>
      ) : null}

      {items.length ? (
        items.map((item, index) => <ActivityItem key={item.id || index} item={item} theme={theme} />)
      ) : !activitiesState.loading ? (
        <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <MaterialCommunityIcons name="history" size={42} color={theme.subText} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Chưa có hoạt động</Text>
          <Text style={[styles.emptyText, { color: theme.subText }]}>Khi có tạo/sửa/xóa task, comment hoặc upload file, lịch sử sẽ hiển thị tại đây.</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 18, paddingBottom: 36 },
  header: { marginBottom: 16 },
  title: { fontSize: 28, fontWeight: "900" },
  subtitle: { fontSize: 15, marginTop: 4 },
  timelineRow: { flexDirection: "row", alignItems: "stretch" },
  timelineLeft: { width: 44, alignItems: "center" },
  iconCircle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  timelineLine: { flex: 1, width: 2, marginTop: 4 },
  activityCard: { flex: 1, borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 14 },
  activityHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  actor: { flex: 1, fontSize: 15, fontWeight: "900" },
  time: { fontSize: 12, fontWeight: "700" },
  message: { fontSize: 15, lineHeight: 21, marginTop: 8 },
  chip: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, marginTop: 10 },
  chipText: { fontSize: 12, fontWeight: "800" },
  emptyCard: { borderWidth: 1, borderRadius: 20, padding: 24, alignItems: "center" },
  emptyTitle: { fontSize: 18, fontWeight: "900", marginTop: 10 },
  emptyText: { fontSize: 14, textAlign: "center", marginTop: 6, lineHeight: 20 },
  errorBox: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 14 },
  errorText: { color: "#B91C1C", fontWeight: "700" },
});
