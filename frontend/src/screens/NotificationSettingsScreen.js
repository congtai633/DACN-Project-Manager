import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Switch, Text } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";

const TEAL = "#0EA5A8";
const BLUE = "#2563EB";
const STORAGE_KEY = "notificationSettings";

function SettingRow({ icon, title, subtitle, value, onValueChange, theme }) {
  return (
    <View style={[styles.row, { borderColor: theme.border }]}>
      <View style={styles.rowLeft}>
        <MaterialCommunityIcons name={icon} size={28} color={TEAL} />
        <View style={styles.rowTextBox}>
          <Text style={[styles.rowTitle, { color: theme.text }]}>{title}</Text>
          <Text style={[styles.rowSubtitle, { color: theme.subText }]}>{subtitle}</Text>
        </View>
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

export default function NotificationSettingsScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const [settings, setSettings] = React.useState({ task: true, project: true, email: true, reminder: true });

  React.useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setSettings(JSON.parse(raw)))
      .catch(() => null);
  }, []);

  const updateSetting = async (key, value) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer}>
      <LinearGradient colors={isDarkMode ? theme.headerCard : ["#ECFEFF", "#DFFBFF", "#F8FAFC"]} style={[styles.headerCard, { borderColor: theme.cardBorder }]}>
        <MaterialCommunityIcons name="bell-cog" size={50} color={TEAL} />
        <Text style={[styles.title, { color: theme.text }]}>Notification Settings</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Bật/tắt các loại thông báo trong app</Text>
      </LinearGradient>

      <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.card, { borderColor: theme.cardBorder }]}>
        <SettingRow icon="clipboard-check-outline" title="Task notifications" subtitle="Thông báo khi task được giao/cập nhật" value={settings.task} onValueChange={(value) => updateSetting("task", value)} theme={theme} />
        <SettingRow icon="folder-multiple-outline" title="Project notifications" subtitle="Thông báo khi project thay đổi" value={settings.project} onValueChange={(value) => updateSetting("project", value)} theme={theme} />
        <SettingRow icon="email-outline" title="Email notifications" subtitle="Nhận thông báo qua email" value={settings.email} onValueChange={(value) => updateSetting("email", value)} theme={theme} />
        <SettingRow icon="alarm" title="Deadline reminders" subtitle="Nhắc nhở trước deadline" value={settings.reminder} onValueChange={(value) => updateSetting("reminder", value)} theme={theme} />

        <Button mode="contained" buttonColor={BLUE} textColor="#FFFFFF" style={styles.button} contentStyle={styles.buttonContent} onPress={() => navigation.goBack()}>Done</Button>
      </LinearGradient>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: { padding: 18, paddingBottom: 34 },
  headerCard: { borderRadius: 28, padding: 24, alignItems: "center", marginBottom: 18, borderWidth: 1 },
  title: { fontSize: 28, fontWeight: "900", marginTop: 12, textAlign: "center" },
  subtitle: { marginTop: 6, textAlign: "center", fontWeight: "700" },
  card: { borderRadius: 24, padding: 16, borderWidth: 1 },
  row: { paddingVertical: 14, borderBottomWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rowLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  rowTextBox: { marginLeft: 12, flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: "900" },
  rowSubtitle: { marginTop: 3, lineHeight: 18 },
  button: { borderRadius: 16, marginTop: 18 },
  buttonContent: { paddingVertical: 7 },
});
