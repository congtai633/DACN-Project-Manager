import React, { useState } from "react";
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from "react-native";
import { Text, TextInput, Button } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { apiRequest } from "../redux-thunk/api/client";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";

export default function VerifyResetPinScreen({ navigation, route }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);

  const [email, setEmail] = useState(route.params?.email || "");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const normalizedEmail = email.trim().toLowerCase();

  const handleVerifyPin = async () => {
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      Alert.alert("Lỗi", "Vui lòng nhập email hợp lệ");
      return;
    }

    if (!/^\d{4}$/.test(pin.trim())) {
      Alert.alert("Lỗi", "Mã PIN phải gồm đúng 4 số");
      return;
    }

    try {
      setLoading(true);
      const result = await apiRequest("/api/iam/auth/verify-reset-pin", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail, pin: pin.trim() }),
      });

      const resetToken = result?.resetToken || result?.token;
      if (!resetToken) {
        throw new Error("Không nhận được mã xác thực đổi mật khẩu");
      }

      navigation.navigate("ResetPassword", {
        email: normalizedEmail,
        token: resetToken,
      });
    } catch (error) {
      console.log("Verify reset PIN error:", error);
      Alert.alert("Lỗi", error.message || "Mã PIN không hợp lệ hoặc đã hết hạn");
    } finally {
      setLoading(false);
    }
  };

  const handleResendPin = async () => {
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      Alert.alert("Lỗi", "Vui lòng nhập email hợp lệ trước khi gửi lại mã");
      return;
    }

    try {
      setResending(true);
      await apiRequest("/api/iam/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      });
      setPin("");
      Alert.alert("Đã gửi lại", "Nếu email này tồn tại, mã PIN mới đã được gửi đến email của bạn.");
    } catch (error) {
      console.log("Resend PIN error:", error);
      Alert.alert("Lỗi", error.message || "Không thể gửi lại mã PIN");
    } finally {
      setResending(false);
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
            <MaterialCommunityIcons name="numeric-4-box-multiple-outline" size={42} color={TEAL} />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>Nhập mã PIN</Text>
          <Text style={[styles.subtitle, { color: theme.subText }]}>Kiểm tra email và nhập mã PIN 4 số để tiếp tục đổi mật khẩu</Text>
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
            label="Email"
            value={email}
            onChangeText={setEmail}
            mode="outlined"
            keyboardType="email-address"
            autoCapitalize="none"
            style={[styles.input, { backgroundColor: theme.surface }]}
            textColor={theme.text}
            outlineColor={theme.border}
            activeOutlineColor={BLUE}
            left={<TextInput.Icon icon="email-outline" />}
          />

          <TextInput
            label="Mã PIN 4 số"
            value={pin}
            onChangeText={(value) => setPin(value.replace(/\D/g, "").slice(0, 4))}
            mode="outlined"
            keyboardType="number-pad"
            maxLength={4}
            style={[styles.pinInput, { backgroundColor: theme.surface }]}
            textColor={theme.text}
            outlineColor={theme.border}
            activeOutlineColor={TEAL}
            left={<TextInput.Icon icon="key-variant" />}
          />

          <Button
            mode="contained"
            icon="check-circle-outline"
            onPress={handleVerifyPin}
            loading={loading}
            disabled={loading || resending}
            buttonColor={TEAL}
            textColor="#FFFFFF"
            style={styles.submitButton}
            contentStyle={styles.buttonContent}
          >
            Xác nhận mã PIN
          </Button>

          <View style={styles.actionRow}>
            <Button
              mode="text"
              compact
              textColor={BLUE}
              onPress={handleResendPin}
              loading={resending}
              disabled={loading || resending}
            >
              Gửi lại mã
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
  formCard: {
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  input: {
    marginBottom: 14,
  },
  pinInput: {
    marginBottom: 14,
    letterSpacing: 6,
  },
  submitButton: {
    marginTop: 4,
    borderRadius: 16,
  },
  buttonContent: {
    paddingVertical: 7,
  },
  actionRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
