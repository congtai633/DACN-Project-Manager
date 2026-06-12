import React, { useState } from "react";
import { useDispatch } from "react-redux";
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
import { loginThunk } from "../redux-thunk";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";

export default function LoginScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Lỗi", "Vui lòng nhập email và mật khẩu");
      return;
    }

    try {
      setLoading(true);

      await dispatch(loginThunk({
        email: email.trim(),
        password,
      })).unwrap();

      navigation.reset({
        index: 0,
        routes: [{ name: "MainTabs" }],
      });
    } catch (error) {
      console.log("Login error:", error);
      Alert.alert("Đăng nhập thất bại", error.message || "Có lỗi xảy ra khi đăng nhập");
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
          colors={isDarkMode ? theme.headerCard : ["#EFF6FF", "#ECFEFF", "#F8FAFC"]}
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
            <MaterialCommunityIcons name="view-dashboard-edit-outline" size={42} color={TEAL} />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>Project Manager</Text>
          <Text style={[styles.subtitle, { color: theme.subText }]}>Đăng nhập để quản lý project, task và deadline của bạn</Text>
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
          <Text style={[styles.formTitle, { color: theme.text }]}>Welcome back</Text>
          <Text style={[styles.formSubtitle, { color: theme.subText }]}>Tiếp tục làm việc với workspace của bạn</Text>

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
            label="Mật khẩu"
            value={password}
            onChangeText={setPassword}
            mode="outlined"
            secureTextEntry={!showPassword}
            style={[styles.input, { backgroundColor: theme.surface }]}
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

          <View style={{ alignItems: "flex-end", marginBottom: 14, marginTop: -6 }}>
            <Button
              mode="text"
              compact
              textColor={TEAL}
              onPress={() => navigation.navigate("ForgotPassword")}
            >
              Quên mật khẩu?
            </Button>
          </View>

          <Button
            mode="contained"
            icon="login"
            onPress={handleLogin}
            loading={loading}
            disabled={loading}
            buttonColor={BLUE}
            textColor="#FFFFFF"
            style={styles.loginButton}
            contentStyle={styles.buttonContent}
          >
            Đăng nhập
          </Button>

          <View style={styles.registerRow}>
            <Text style={[styles.registerText, { color: theme.subText }]}>Chưa có tài khoản?</Text>
            <Button
              mode="text"
              compact
              textColor={TEAL}
              onPress={() => navigation.navigate("Register")}
            >
              Đăng ký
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
    fontSize: 32,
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
  formTitle: {
    fontSize: 24,
    fontWeight: "900",
  },
  formSubtitle: {
    marginTop: 4,
    marginBottom: 18,
  },
  input: {
    marginBottom: 14,
  },
  loginButton: {
    marginTop: 4,
    borderRadius: 16,
  },
  buttonContent: {
    paddingVertical: 7,
  },
  registerRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  registerText: {
    fontWeight: "600",
  },
});
