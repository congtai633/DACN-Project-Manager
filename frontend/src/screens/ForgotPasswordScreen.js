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

export default function ForgotPasswordScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const normalizedEmail = email.trim().toLowerCase();

  const handleForgotPassword = async () => {
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      Alert.alert("Lỗi", "Vui lòng nhập một email hợp lệ");
      return;
    }

    try {
      setLoading(true);

      await apiRequest("/api/iam/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      });

      Alert.alert(
        "Kiểm tra email",
        "Nếu email này tồn tại trong hệ thống, chúng tôi đã gửi mã PIN 4 số để khôi phục mật khẩu.",
        [
          {
            text: "Nhập mã PIN",
            onPress: () => navigation.navigate("VerifyResetPin", { email: normalizedEmail }),
          },
        ]
      );
    } catch (error) {
      console.log("Forgot password error:", error);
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
            <MaterialCommunityIcons name="lock-reset" size={42} color={TEAL} />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>Forgot Password?</Text>
          <Text style={[styles.subtitle, { color: theme.subText }]}>Nhập email của bạn để nhận mã PIN 4 số khôi phục mật khẩu</Text>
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

          <Button
            mode="contained"
            icon="email-fast-outline"
            onPress={handleForgotPassword}
            loading={loading}
            disabled={loading}
            buttonColor={TEAL}
            textColor="#FFFFFF"
            style={styles.submitButton}
            contentStyle={styles.buttonContent}
          >
            Gửi mã PIN
          </Button>

          <View style={styles.backRow}>
            <Button
              mode="text"
              compact
              textColor={BLUE}
              onPress={() => navigation.navigate("Login")}
            >
              Quay lại Đăng nhập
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
  },
});
