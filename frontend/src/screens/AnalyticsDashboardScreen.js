import React from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { fetchAnalytics, selectAnalytics } from "../redux-thunk";

const BLUE = "#2563EB";
const GREEN = "#16A34A";
const ORANGE = "#F97316";
const RED = "#EF4444";
const TEAL = "#0EA5A8";

function getStatusColor(status) {
  const value = String(status || "").toLowerCase();
  if (value.includes("done") || value.includes("complete")) return GREEN;
  if (value.includes("progress") || value.includes("doing")) return BLUE;
  if (value.includes("todo") || value.includes("pending")) return ORANGE;
  if (value.includes("overdue") || value.includes("late")) return RED;
  return TEAL;
}

function SummaryCard({ title, value, icon, color, theme }) {
  return (
    <View style={[styles.summaryCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={[styles.summaryIcon, { backgroundColor: `${color}18` }]}>
        <MaterialCommunityIcons name={icon} size={24} color={color} />
      </View>
      <Text style={[styles.summaryTitle, { color: theme.subText }]}>{title}</Text>
      <Text style={[styles.summaryValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

function BarRow({ label, count, max, color, theme }) {
  const width = max > 0 ? Math.max(8, (Number(count || 0) / max) * 100) : 0;

  return (
    <View style={styles.barRow}>
      <View style={styles.barHeader}>
        <Text numberOfLines={1} style={[styles.barLabel, { color: theme.text }]}>{label}</Text>
        <Text style={[styles.barValue, { color: theme.subText }]}>{count}</Text>
      </View>
      <View style={[styles.barTrack, { backgroundColor: theme.surface2 }]}>
        <View style={[styles.barFill, { width: `${width}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}



function ChartCard({ title, icon, children, theme }) {
  return (
    <View style={[styles.chartCard, { backgroundColor: theme.surface, borderColor: theme.border }]}> 
      <View style={styles.chartHeader}>
        <View style={[styles.chartIconBox, { backgroundColor: `${BLUE}14` }]}> 
          <MaterialCommunityIcons name={icon} size={20} color={BLUE} />
        </View>
        <Text style={[styles.chartTitle, { color: theme.text }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function ColumnChart({ data, labelKey, valueKey, max, colorGetter, theme }) {
  if (!data.length) {
    return <Text style={[styles.emptyText, { color: theme.subText }]}>Chưa có dữ liệu biểu đồ.</Text>;
  }

  return (
    <View style={styles.columnChartWrap}>
      {data.map((item, index) => {
        const value = Number(item[valueKey] || 0);
        const height = max > 0 ? Math.max(12, (value / max) * 130) : 0;
        const label = String(item[labelKey] || "N/A");
        return (
          <View key={`${label}-${index}`} style={styles.columnItem}>
            <Text style={[styles.columnValue, { color: theme.text }]}>{value}</Text>
            <View style={[styles.columnTrack, { backgroundColor: theme.surface2 }]}> 
              <View style={[styles.columnBar, { height, backgroundColor: colorGetter(item, index) }]} />
            </View>
            <Text numberOfLines={1} style={[styles.columnLabel, { color: theme.subText }]}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}

function ProgressDonutLike({ done, total, theme }) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const undone = Math.max(0, total - done);

  return (
    <View style={styles.progressChartWrap}>
      <View style={[styles.progressCircle, { borderColor: theme.surface2 }]}> 
        <View style={[styles.progressCircleInner, { backgroundColor: theme.surface }]}> 
          <Text style={[styles.progressPercent, { color: GREEN }]}>{percent}%</Text>
          <Text style={[styles.progressLabel, { color: theme.subText }]}>Done</Text>
        </View>
      </View>
      <View style={styles.progressLegend}>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: GREEN }]} />
          <Text style={[styles.legendText, { color: theme.text }]}>Done: {done}</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: ORANGE }]} />
          <Text style={[styles.legendText, { color: theme.text }]}>Chưa done: {undone}</Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.surface2 }]}> 
          <View style={[styles.progressFill, { width: `${percent}%`, backgroundColor: GREEN }]} />
        </View>
      </View>
    </View>
  );
}

function Section({ title, icon, children, theme }) {
  return (
    <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name={icon} size={22} color={BLUE} />
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function AnalyticsDashboardScreen() {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const analytics = useSelector(selectAnalytics);

  React.useEffect(() => {
    dispatch(fetchAnalytics());
  }, [dispatch]);

  const byStatus = analytics.byStatus || [];
  const byAssignee = analytics.byAssignee || [];
  const overdue = analytics.overdue || [];
  const totalTasks = byStatus.reduce((sum, item) => sum + Number(item.count || 0), 0);
  const doneTasks = byStatus
    .filter((item) => String(item.status || "").toLowerCase().includes("done"))
    .reduce((sum, item) => sum + Number(item.count || 0), 0);
  const maxStatus = Math.max(1, ...byStatus.map((item) => Number(item.count || 0)));
  const maxAssignee = Math.max(1, ...byAssignee.map((item) => Number(item.count || 0)));
  const topAssignees = [...byAssignee].sort((a, b) => Number(b.count || 0) - Number(a.count || 0)).slice(0, 5);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={analytics.loading} onRefresh={() => dispatch(fetchAnalytics())} />
      }
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Analytics Dashboard</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Thống kê nhanh tiến độ project và task</Text>
      </View>

      {analytics.loading && !totalTasks ? (
        <ActivityIndicator style={{ marginVertical: 24 }} />
      ) : null}

      {analytics.error ? (
        <View style={[styles.errorBox, { backgroundColor: "#FEF2F2", borderColor: "#FCA5A5" }]}>
          <Text style={styles.errorText}>{analytics.error}</Text>
          <Button onPress={() => dispatch(fetchAnalytics())}>Retry</Button>
        </View>
      ) : null}

      <View style={styles.summaryGrid}>
        <SummaryCard title="Total Tasks" value={totalTasks} icon="format-list-checks" color={BLUE} theme={theme} />
        <SummaryCard title="Completed" value={doneTasks} icon="check-circle" color={GREEN} theme={theme} />
        <SummaryCard title="Overdue" value={overdue.length} icon="alert-circle" color={RED} theme={theme} />
      </View>



      <View style={styles.chartGrid}>
        <ChartCard title="Task Status Chart" icon="chart-box-outline" theme={theme}>
          <ColumnChart
            data={byStatus}
            labelKey="status"
            valueKey="count"
            max={maxStatus}
            colorGetter={(item) => getStatusColor(item.status)}
            theme={theme}
          />
        </ChartCard>

        <ChartCard title="Completion Rate" icon="progress-check" theme={theme}>
          <ProgressDonutLike done={doneTasks} total={totalTasks} theme={theme} />
        </ChartCard>
      </View>

      <ChartCard title="Top Assignees Chart" icon="account-multiple-check-outline" theme={theme}>
        <ColumnChart
          data={topAssignees}
          labelKey="name"
          valueKey="count"
          max={maxAssignee}
          colorGetter={() => TEAL}
          theme={theme}
        />
      </ChartCard>

      <Section title="Tasks by Status" icon="chart-bar" theme={theme}>
        {byStatus.length ? (
          byStatus.map((item) => (
            <BarRow
              key={item.status}
              label={item.status}
              count={item.count}
              max={maxStatus}
              color={getStatusColor(item.status)}
              theme={theme}
            />
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.subText }]}>Chưa có dữ liệu trạng thái.</Text>
        )}
      </Section>

      <Section title="Tasks by Assignee" icon="account-group" theme={theme}>
        {byAssignee.length ? (
          byAssignee.map((item, index) => (
            <BarRow
              key={`${item.name}-${index}`}
              label={item.name}
              count={item.count}
              max={maxAssignee}
              color={TEAL}
              theme={theme}
            />
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.subText }]}>Chưa có dữ liệu người phụ trách.</Text>
        )}
      </Section>

      <Section title="Overdue Tasks" icon="clock-alert-outline" theme={theme}>
        {overdue.length ? (
          overdue.slice(0, 8).map((task, index) => (
            <View key={task.id || index} style={[styles.overdueItem, { borderColor: theme.border }]}>
              <View style={[styles.overdueIcon, { backgroundColor: "#FEE2E2" }]}>
                <MaterialCommunityIcons name="alert" size={18} color={RED} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.overdueTitle, { color: theme.text }]}>{task.title}</Text>
                <Text style={[styles.overdueMeta, { color: theme.subText }]}>
                  {task.project} • {task.assignee}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.subText }]}>Không có task trễ hạn.</Text>
        )}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 18, paddingBottom: 32 },
  header: { marginBottom: 16 },
  title: { fontSize: 28, fontWeight: "900" },
  subtitle: { fontSize: 15, marginTop: 4 },
  summaryGrid: { flexDirection: "row", gap: 10, marginBottom: 16 },
  summaryCard: { flex: 1, borderWidth: 1, borderRadius: 18, padding: 14 },
  summaryIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  summaryTitle: { fontSize: 12, fontWeight: "700" },
  summaryValue: { fontSize: 26, fontWeight: "900", marginTop: 3 },

  chartGrid: { flexDirection: "row", gap: 12, marginBottom: 16 },
  chartCard: { flex: 1, borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 16 },
  chartHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  chartIconBox: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  chartTitle: { fontSize: 16, fontWeight: "900" },
  columnChartWrap: { height: 190, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around", gap: 8 },
  columnItem: { flex: 1, alignItems: "center", justifyContent: "flex-end", minWidth: 44 },
  columnValue: { fontSize: 12, fontWeight: "900", marginBottom: 6 },
  columnTrack: { height: 130, width: "72%", borderRadius: 12, justifyContent: "flex-end", overflow: "hidden" },
  columnBar: { width: "100%", borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  columnLabel: { width: "100%", textAlign: "center", fontSize: 11, fontWeight: "700", marginTop: 8 },
  progressChartWrap: { minHeight: 190, alignItems: "center", justifyContent: "center", gap: 14 },
  progressCircle: { width: 116, height: 116, borderRadius: 58, borderWidth: 12, alignItems: "center", justifyContent: "center" },
  progressCircleInner: { width: 82, height: 82, borderRadius: 41, alignItems: "center", justifyContent: "center" },
  progressPercent: { fontSize: 24, fontWeight: "900" },
  progressLabel: { fontSize: 12, fontWeight: "800" },
  progressLegend: { width: "100%", gap: 8 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, fontWeight: "800" },
  progressTrack: { height: 9, borderRadius: 999, overflow: "hidden", marginTop: 4 },
  progressFill: { height: "100%", borderRadius: 999 },
  sectionCard: { borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 16 },
  sectionHeader: { flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 8 },
  sectionTitle: { fontSize: 18, fontWeight: "900" },
  barRow: { marginBottom: 14 },
  barHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 7 },
  barLabel: { flex: 1, fontSize: 14, fontWeight: "800", marginRight: 10 },
  barValue: { fontSize: 14, fontWeight: "800" },
  barTrack: { height: 10, borderRadius: 999, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 999 },
  overdueItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderBottomWidth: 1 },
  overdueIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  overdueTitle: { fontSize: 15, fontWeight: "800" },
  overdueMeta: { fontSize: 13, marginTop: 2 },
  emptyText: { fontSize: 14, fontStyle: "italic", paddingVertical: 8 },
  errorBox: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 14 },
  errorText: { color: "#B91C1C", fontWeight: "700" },
});
