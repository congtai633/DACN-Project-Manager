import React, { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from "react-native";
import { Text, TextInput, Button, HelperText } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { apiRequest } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";

export default function ResetPasswordScreen({ navigation, route }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);

  const [token, setToken] = useState(route.params?.token || route.params?.resetToken || "");
  const [email, setEmail] = useState(route.params?.email || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (route.params?.token || route.params?.resetToken) {
      setToken(String(route.params.token || route.params.resetToken));
    }
    if (route.params?.email) {
      setEmail(String(route.params.email));
    }
  }, [route.params?.token, route.params?.resetToken, route.params?.email]);

  const isPasswordValid = (value) => {
    return (
      value.length >= 8 &&
      /[A-Z]/.test(value) &&
      /[0-9]/.test(value) &&
      /[^a-zA-Z0-9]/.test(value)
    );
  };

  const passwordHasValue = password.length > 0;
  const passwordMatched = confirmPassword.length === 0 || password === confirmPassword;

  const handleResetPassword = async () => {
    if (!token.trim()) {
      Alert.alert(
        "Lỗi",
        "Phiên xác thực đã hết hạn hoặc chưa xác thực mã PIN. Vui lòng gửi lại mã PIN.",
        [{ text: "OK", onPress: () => navigation.navigate("ForgotPassword") }]
      );
      return;
    }

    if (!password.trim() || !confirmPassword.trim()) {
      Alert.alert("Lỗi", "Vui lòng nhập đầy đủ thông tin");
      return;
    }

    if (!isPasswordValid(password)) {
      Alert.alert(
        "Lỗi",
        "Mật khẩu phải có ít nhất 8 ký tự, 1 chữ hoa, 1 số và 1 ký tự đặc biệt. Ví dụ: Abc@12345"
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Lỗi", "Mật khẩu xác nhận không khớp");
      return;
    }

    try {
      setLoading(true);

      await apiRequest("/api/iam/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: token.trim(), password }),
      });

      Alert.alert(
        "Thành công",
        "Đổi mật khẩu thành công. Vui lòng đăng nhập lại.",
        [
          { text: "OK", onPress: () => navigation.navigate("Login") }
        ]
      );
    } catch (error) {
      console.log("Reset password error:", error);
      Alert.alert("Lỗi", error.message || "Có lỗi xảy ra");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={isDarkMode ? theme.headerCard : ["#F0FDFA", "#EFF6FF", "#F8FAFC"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.heroCard,
            {
              borderColor: theme.cardBorder,
              shadowColor: theme.shadow,
            },
          ]}
        >
          <View style={styles.circleOne} />
          <View style={styles.circleTwo} />

          <View style={[styles.logoBox, { backgroundColor: theme.softWhite }]}> 
            <MaterialCommunityIcons name="shield-lock-outline" size={42} color={TEAL} />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>Reset Password</Text>
          <Text style={[styles.subtitle, { color: theme.subText }]}>Nhập mật khẩu mới cho tài khoản của bạn</Text>
          {email ? <Text style={[styles.emailText, { color: theme.subText }]}>{email}</Text> : null}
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
          <TextInput
            label="Mật khẩu mới"
            value={password}
            onChangeText={setPassword}
            mode="outlined"
            secureTextEntry={!showPassword}
            style={[styles.inputSmallGap, { backgroundColor: theme.surface }]}
            textColor={theme.text}
            outlineColor={theme.border}
            activeOutlineColor={TEAL}
            left={<TextInput.Icon icon="lock-outline" />}
            right={
              <TextInput.Icon
                icon={showPassword ? "eye-off-outline" : "eye-outline"}
                onPress={() => setShowPassword(!showPassword)}
              />
            }
          />

          <View style={[styles.passwordHint, { backgroundColor: isDarkMode ? "rgba(14,165,168,0.12)" : "#ECFEFF" }]}> 
            <MaterialCommunityIcons
              name={passwordHasValue && isPasswordValid(password) ? "check-circle-outline" : "shield-key-outline"}
              size={18}
              color={passwordHasValue && isPasswordValid(password) ? GREEN : TEAL}
            />
            <Text style={[styles.passwordHintText, { color: theme.subText }]}>Tối thiểu 8 ký tự, gồm chữ hoa, số và ký tự đặc biệt</Text>
          </View>

          <TextInput
            label="Nhập lại mật khẩu mới"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            mode="outlined"
            secureTextEntry={!showPassword}
            style={[styles.inputSmallGap, { backgroundColor: theme.surface }]}
            textColor={theme.text}
            outlineColor={theme.border}
            activeOutlineColor={passwordMatched ? TEAL : "#EF4444"}
            left={<TextInput.Icon icon="lock-check-outline" />}
          />

          <HelperText type={passwordMatched ? "info" : "error"} visible={!passwordMatched}>
            Mật khẩu xác nhận không khớp
          </HelperText>

          <Button
            mode="contained"
            icon="content-save-outline"
            onPress={handleResetPassword}
            loading={loading}
            disabled={loading}
            buttonColor={TEAL}
            textColor="#FFFFFF"
            style={styles.submitButton}
            contentStyle={styles.buttonContent}
          >
            Đổi Mật Khẩu
          </Button>

          <View style={styles.backRow}>
            <Button
              mode="text"
              compact
              textColor={BLUE}
              onPress={() => navigation.navigate("VerifyResetPin", { email })}
            >
              Quay lại nhập PIN
            </Button>
            <Button
              mode="text"
              compact
              textColor={BLUE}
              onPress={() => navigation.navigate("Login")}
            >
              Hủy
            </Button>
          </View>
        </LinearGradient>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    paddingVertical: 36,
  },
  heroCard: {
    borderRadius: 30,
    padding: 24,
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
    marginBottom: 18,
  },
  circleOne: {
    position: "absolute",
    right: -46,
    top: -38,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(14,165,168,0.14)",
  },
  circleTwo: {
    position: "absolute",
    left: -56,
    bottom: -48,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(37,99,235,0.12)",
  },
  logoBox: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    textAlign: "center",
  },
  subtitle: {
    textAlign: "center",
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
  },
  emailText: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: "700",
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
  inputSmallGap: {
    marginBottom: 8,
  },
  passwordHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 14,
  },
  passwordHintText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  submitButton: {
    marginTop: 4,
    borderRadius: 16,
  },
  buttonContent: {
    paddingVertical: 7,
  },
  backRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
  },
});
