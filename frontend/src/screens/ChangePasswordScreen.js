import React from "react";
import { ScrollView, StyleSheet, Alert } from "react-native";
import { Button, Text, TextInput } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { apiRequest } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const ORANGE = "#F97316";

export default function ChangePasswordScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrentPassword, setShowCurrentPassword] = React.useState(false);
  const [showNewPassword, setShowNewPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const isPasswordValid = (value) =>
    value.length >= 8 &&
    /[A-Z]/.test(value) &&
    /[0-9]/.test(value) &&
    /[^a-zA-Z0-9]/.test(value);

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập đầy đủ mật khẩu.");
      return;
    }
    if (!isPasswordValid(newPassword)) {
      Alert.alert("Mật khẩu yếu", "Mật khẩu mới phải có ít nhất 8 ký tự, 1 chữ hoa, 1 số và 1 ký tự đặc biệt.");
      return;
      Alert.alert("Mật khẩu yếu", "Mật khẩu mới nên có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Không khớp", "Xác nhận mật khẩu mới chưa đúng.");
      return;
    }

    try {
      setLoading(true);
      await apiRequest("/api/iam/auth/change-password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      Alert.alert("Thành công", "Mật khẩu đã được thay đổi.", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      Alert.alert("Không đổi được mật khẩu", error.message || "API đổi mật khẩu thất bại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer}>
      <LinearGradient colors={isDarkMode ? theme.headerCard : ["#FFF7ED", "#FEF3C7", "#F8FAFC"]} style={[styles.headerCard, { borderColor: theme.cardBorder }]}>
        <MaterialCommunityIcons name="lock-reset" size={50} color={ORANGE} />
        <Text style={[styles.title, { color: theme.text }]}>Change Password</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Đổi mật khẩu để bảo vệ tài khoản</Text>
      </LinearGradient>

      <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.formCard, { borderColor: theme.cardBorder }]}>
        <TextInput
          label="Current password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          mode="outlined"
          secureTextEntry={!showCurrentPassword}
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={ORANGE}
          left={<TextInput.Icon icon="lock-outline" />}
          right={<TextInput.Icon icon={showCurrentPassword ? "eye-off-outline" : "eye-outline"} onPress={() => setShowCurrentPassword((value) => !value)} />}
        />
        <TextInput
          label="New password"
          value={newPassword}
          onChangeText={setNewPassword}
          mode="outlined"
          secureTextEntry={!showNewPassword}
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={ORANGE}
          left={<TextInput.Icon icon="lock-plus-outline" />}
          right={<TextInput.Icon icon={showNewPassword ? "eye-off-outline" : "eye-outline"} onPress={() => setShowNewPassword((value) => !value)} />}
        />
        <TextInput
          label="Confirm new password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          mode="outlined"
          secureTextEntry={!showConfirmPassword}
          style={[styles.input, { backgroundColor: theme.surface }]}
          textColor={theme.text}
          outlineColor={theme.border}
          activeOutlineColor={ORANGE}
          left={<TextInput.Icon icon="lock-check-outline" />}
          right={<TextInput.Icon icon={showConfirmPassword ? "eye-off-outline" : "eye-outline"} onPress={() => setShowConfirmPassword((value) => !value)} />}
        />

        <Button mode="contained" buttonColor={BLUE} textColor="#FFFFFF" loading={loading} disabled={loading} onPress={handleChangePassword} style={styles.button} contentStyle={styles.buttonContent}>Change Password</Button>
        <Button mode="text" textColor={ORANGE} onPress={() => navigation.goBack()}>Cancel</Button>
      </LinearGradient>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: { padding: 18, paddingBottom: 34 },
  headerCard: { borderRadius: 28, padding: 24, alignItems: "center", marginBottom: 18, borderWidth: 1 },
  title: { fontSize: 30, fontWeight: "900", marginTop: 12 },
  subtitle: { marginTop: 6, textAlign: "center", fontWeight: "700" },
  formCard: { borderRadius: 24, padding: 18, borderWidth: 1 },
  input: { marginBottom: 14 },
  button: { borderRadius: 16, marginTop: 4 },
  buttonContent: { paddingVertical: 7 },
});
