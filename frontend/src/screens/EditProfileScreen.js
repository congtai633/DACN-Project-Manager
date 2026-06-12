import React from "react";
import { ScrollView, StyleSheet, Alert, View, TouchableOpacity } from "react-native";
import { Avatar, Button, Text, TextInput } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useDispatch, useSelector } from "react-redux";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { apiRequest, saveCurrentUser } from "../redux-thunk/api/client";
import { selectCurrentUser, setLocalUser } from "../redux-thunk";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";

function initialsOf(name) {
  return String(name || "ND")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function EditProfileScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser) || {};

  const [fullName, setFullName] = React.useState(user.fullName || user.name || "");
  const [email, setEmail] = React.useState(user.email || "");
  const [phone, setPhone] = React.useState(user.phone || "");
  const [avatarUri, setAvatarUri] = React.useState(user.avatarUri || user.avatarUrl || user.avatar || user.photoURL || user.image || "");
  const [loading, setLoading] = React.useState(false);

  const pickAvatarFromLibrary = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Không có quyền truy cập", "Bạn cần cho phép app truy cập thư viện ảnh để đổi avatar.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets?.length > 0) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert("Lỗi", error.message || "Không chọn được ảnh từ thư viện.");
    }
  };

  const removeAvatar = () => {
    setAvatarUri("");
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập họ tên.");
      return;
      Alert.alert("Thiếu thông tin", "Vui lòng nhập họ tên và email.");
      return;
    }

    const avatarValue = avatarUri.trim();
    const localPayload = {
      fullName: fullName.trim(),
      name: fullName.trim(),
      email: user.email || email.trim(),
      phone: phone.trim(),
      avatarUri: avatarValue,
      avatarUrl: avatarValue,
      avatar: avatarValue,
      photoURL: avatarValue,
      image: avatarValue,
    };
    const serverPayload = { fullName: fullName.trim() };
    if (!avatarValue) {
      serverPayload.avatarUrl = null;
    } else if (/^https?:\/\//i.test(avatarValue)) {
      serverPayload.avatarUrl = avatarValue;
    }

    try {
      setLoading(true);
      let updatedUser = { ...user, ...localPayload };
      try {
        const data = await apiRequest("/api/iam/users/me", {
          method: "PUT",
          body: JSON.stringify(serverPayload),
        });
        updatedUser = {
          ...updatedUser,
          ...(data?.user || data || {}),
          avatarUri: avatarValue,
          avatarUrl: avatarValue || (data?.user || data || {})?.avatarUrl || "",
        };
      } catch (apiError) {
        console.log("Update profile API fallback:", apiError.message);
      }

      await saveCurrentUser(updatedUser);
      dispatch(setLocalUser(updatedUser));
      Alert.alert("Thành công", "Thông tin cá nhân và avatar đã được cập nhật.", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      Alert.alert("Lỗi", error.message || "Không cập nhật được profile.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer}>
      <LinearGradient colors={isDarkMode ? theme.headerCard : ["#ECFEFF", "#EFF6FF", "#F8FAFC"]} style={[styles.headerCard, { borderColor: theme.cardBorder }]}>
        <TouchableOpacity activeOpacity={0.85} onPress={pickAvatarFromLibrary} style={styles.avatarWrap}>
          {avatarUri.trim() ? (
            <Avatar.Image size={104} source={{ uri: avatarUri.trim() }} style={styles.avatarImage} />
          ) : (
            <Avatar.Text size={104} label={initialsOf(fullName)} style={styles.avatarText} labelStyle={styles.avatarLabel} />
          )}
          <View style={styles.cameraBadge}>
            <MaterialCommunityIcons name="camera" size={18} color="#FFFFFF" />
          </View>
        </TouchableOpacity>

        <Text style={[styles.title, { color: theme.text }]}>Edit Profile</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Bấm vào avatar để chọn ảnh từ thư viện máy</Text>

        <View style={styles.avatarActions}>
          <Button mode="contained-tonal" onPress={pickAvatarFromLibrary} textColor={TEAL} style={styles.avatarButton} icon="image-plus">
            Chọn ảnh
          </Button>
          {!!avatarUri.trim() && (
            <Button mode="text" onPress={removeAvatar} textColor="#EF4444" style={styles.avatarButton} icon="trash-can-outline">
              Xóa ảnh
            </Button>
          )}
        </View>
      </LinearGradient>

      <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.formCard, { borderColor: theme.cardBorder }]}>
        <TextInput label="Full name" value={fullName} onChangeText={setFullName} mode="outlined" style={[styles.input, { backgroundColor: theme.surface }]} textColor={theme.text} outlineColor={theme.border} activeOutlineColor={TEAL} left={<TextInput.Icon icon="account-outline" />} />
        <TextInput label="Email" value={email} onChangeText={setEmail} mode="outlined" keyboardType="email-address" autoCapitalize="none" editable={false} style={[styles.input, { backgroundColor: theme.surface }]} textColor={theme.text} outlineColor={theme.border} activeOutlineColor={TEAL} left={<TextInput.Icon icon="email-outline" />} />
        <TextInput label="Phone" value={phone} onChangeText={setPhone} mode="outlined" keyboardType="phone-pad" style={[styles.input, { backgroundColor: theme.surface }]} textColor={theme.text} outlineColor={theme.border} activeOutlineColor={TEAL} left={<TextInput.Icon icon="phone-outline" />} />
        <Text style={[styles.helper, { color: theme.subText }]}>Avatar sẽ được lưu trong máy và hiển thị lại ở Profile/Workspace.</Text>

        <Button mode="contained" buttonColor={BLUE} textColor="#FFFFFF" loading={loading} disabled={loading} onPress={handleSave} style={styles.button} contentStyle={styles.buttonContent}>Save Profile</Button>
        <Button mode="text" textColor={TEAL} onPress={() => navigation.goBack()}>Cancel</Button>
      </LinearGradient>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: { padding: 18, paddingBottom: 34 },
  headerCard: { borderRadius: 28, padding: 24, alignItems: "center", marginBottom: 18, borderWidth: 1 },
  avatarWrap: { position: "relative" },
  avatarImage: { backgroundColor: "#E2E8F0" },
  avatarText: { backgroundColor: TEAL },
  avatarLabel: { fontWeight: "900" },
  cameraBadge: { position: "absolute", right: 0, bottom: 0, width: 34, height: 34, borderRadius: 17, backgroundColor: BLUE, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#FFFFFF" },
  avatarActions: { flexDirection: "row", alignItems: "center", justifyContent: "center", flexWrap: "wrap", marginTop: 14, gap: 8 },
  avatarButton: { borderRadius: 14 },
  title: { fontSize: 30, fontWeight: "900", marginTop: 12 },
  subtitle: { marginTop: 6, textAlign: "center", fontWeight: "700" },
  formCard: { borderRadius: 24, padding: 18, borderWidth: 1 },
  input: { marginBottom: 14 },
  helper: { marginTop: -2, marginBottom: 14, fontWeight: "700" },
  button: { borderRadius: 16, marginTop: 4 },
  buttonContent: { paddingVertical: 7 },
});
