import React from "react";
import { ScrollView, StyleSheet, View, Alert } from "react-native";
import { Text, TextInput, Button } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useDispatch } from "react-redux";

import { ThemeContext } from "../../App";
import { getScreenTheme } from "../theme/appTheme";
import { createWorkspaceThunk, fetchWorkspaces } from "../redux-thunk";

const BLUE = "#2563EB";
const TEAL = "#0EA5A8";

export default function CreateWorkspaceScreen({ navigation }) {
  const { isDarkMode } = React.useContext(ThemeContext);
  const theme = getScreenTheme(isDarkMode);
  const dispatch = useDispatch();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập tên workspace.");
      return;
    }

    try {
      setLoading(true);
      const slugBase = name
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const generatedSlug = `${slugBase || "workspace"}-${Date.now()}`;
      await dispatch(createWorkspaceThunk({ name: name.trim(), slug: generatedSlug, description: description.trim() })).unwrap();
      await dispatch(fetchWorkspaces());
      Alert.alert("Thành công", "Bạn là admin của workspace vừa tạo.", [{ text: "OK", onPress: () => navigation.goBack() }]);
    } catch (error) {
      Alert.alert("Không tạo được workspace", error.message || "API tạo workspace thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={isDarkMode ? theme.headerCard : ["#ECFEFF", "#EFF6FF", "#F8FAFC"]} style={[styles.headerCard, { borderColor: theme.cardBorder }]}>
        <MaterialCommunityIcons name="office-building-plus" size={52} color={TEAL} />
        <Text style={[styles.title, { color: theme.text }]}>Create Workspace</Text>
        <Text style={[styles.subtitle, { color: theme.subText }]}>Người tạo workspace sẽ là admin của workspace đó.</Text>
      </LinearGradient>

      <LinearGradient colors={isDarkMode ? theme.whiteCard : ["#FFFFFF", "#F8FAFC"]} style={[styles.formCard, { borderColor: theme.cardBorder }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Workspace Information</Text>
        <TextInput label="Workspace name *" value={name} onChangeText={setName} mode="outlined" style={[styles.input, { backgroundColor: theme.surface }]} textColor={theme.text} outlineColor={theme.border} activeOutlineColor={BLUE} left={<TextInput.Icon icon="office-building" />} />
        <TextInput label="Description" value={description} onChangeText={setDescription} mode="outlined" multiline numberOfLines={4} style={[styles.input, { backgroundColor: theme.surface }]} textColor={theme.text} outlineColor={theme.border} activeOutlineColor={TEAL} left={<TextInput.Icon icon="text-box-outline" />} />
        <Button mode="contained" icon="content-save" buttonColor={BLUE} textColor="#FFFFFF" loading={loading} disabled={loading} style={styles.button} contentStyle={styles.buttonContent} onPress={handleCreate}>
          Save Workspace
        </Button>
      </LinearGradient>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: { padding: 18, paddingBottom: 34 },
  headerCard: { borderRadius: 30, padding: 24, alignItems: "center", borderWidth: 1, marginBottom: 18 },
  title: { fontSize: 32, fontWeight: "900", marginTop: 12, textAlign: "center" },
  subtitle: { marginTop: 6, textAlign: "center", fontWeight: "700" },
  formCard: { borderRadius: 28, padding: 20, borderWidth: 1 },
  sectionTitle: { fontSize: 24, fontWeight: "900", marginBottom: 14 },
  input: { marginBottom: 14 },
  button: { borderRadius: 18, marginTop: 8 },
  buttonContent: { paddingVertical: 8 },
});
