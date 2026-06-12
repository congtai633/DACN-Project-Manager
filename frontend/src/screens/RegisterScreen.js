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
import { Text, TextInput, Button, HelperText } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { registerThunk } from "../redux-thunk";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";
const GREEN = "#16A34A";

export default function RegisterScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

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

  const handleRegister = async () => {
    if (
      !fullName.trim() ||
      !email.trim() ||
      !password.trim() ||
      !confirmPassword.trim()
    ) {
      Alert.alert("Lỗi", "Vui lòng nhập đầy đủ thông tin");
      return;
    }

    if (!email.includes("@")) {
      Alert.alert("Lỗi", "Email không hợp lệ");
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

      await dispatch(
        registerThunk({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        })
      ).unwrap();

      navigation.reset({
        index: 0,
        routes: [{ name: "MainTabs" }],
      });
    } catch (error) {
      console.log("Register error:", error);
      Alert.alert("Đăng ký thất bại", error.message || "Có lỗi xảy ra khi đăng ký");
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
            <MaterialCommunityIcons name="account-plus-outline" size={42} color={TEAL} />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>Create Account</Text>
          <Text style={[styles.subtitle, { color: theme.subText }]}>Tạo tài khoản để quản lý project, task và deadline dễ dàng hơn</Text>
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
          <Text style={[styles.formTitle, { color: theme.text }]}>Đăng ký tài khoản</Text>
          <Text style={[styles.formSubtitle, { color: theme.subText }]}>Nhập thông tin để bắt đầu workspace mới</Text>

          <TextInput
            label="Họ và tên"
            value={fullName}
            onChangeText={setFullName}
            mode="outlined"
            style={[styles.input, { backgroundColor: theme.surface }]}
            textColor={theme.text}
            outlineColor={theme.border}
            activeOutlineColor={TEAL}
            left={<TextInput.Icon icon="account-outline" />}
          />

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
            label="Nhập lại mật khẩu"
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
            icon="account-plus-outline"
            onPress={handleRegister}
            loading={loading}
            disabled={loading}
            buttonColor={TEAL}
            textColor="#FFFFFF"
            style={styles.registerButton}
            contentStyle={styles.buttonContent}
          >
            Đăng ký
          </Button>

          <View style={styles.loginRow}>
            <Text style={[styles.loginText, { color: theme.subText }]}>Đã có tài khoản?</Text>
            <Button
              mode="text"
              compact
              textColor={BLUE}
              onPress={() => navigation.navigate("Login")}
            >
              Đăng nhập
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
  registerButton: {
    marginTop: 4,
    borderRadius: 16,
  },
  buttonContent: {
    paddingVertical: 7,
  },
  loginRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  loginText: {
    fontSize: 14,
  },
});
