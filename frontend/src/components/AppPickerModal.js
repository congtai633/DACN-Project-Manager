import React from "react";
import { Modal, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";

const TEAL = "#0EA5A8";

export default function AppPickerModal({
  visible,
  title = "Select",
  items = [],
  selectedValue,
  getLabel = (item) => item?.label || String(item),
  getValue = (item) => item?.value || item?.id || item,
  getSubtitle,
  icon = "chevron-right",
  theme,
  onSelect,
  onDismiss,
  emptyText = "Không có dữ liệu",
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.overlay}>
        <TouchableOpacity activeOpacity={1} style={styles.backdrop} onPress={onDismiss} />
        <View style={[styles.sheet, { backgroundColor: theme?.surface || "#fff", borderColor: theme?.cardBorder || "#e5e7eb" }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme?.text || "#111827" }]}>{title}</Text>
            <TouchableOpacity onPress={onDismiss}>
              <MaterialCommunityIcons name="close-circle" size={30} color={theme?.subText || "#64748b"} />
            </TouchableOpacity>
          </View>

          {items.length === 0 ? (
            <View style={styles.emptyBox}>
              <MaterialCommunityIcons name="database-off-outline" size={34} color={theme?.subText || "#64748b"} />
              <Text style={[styles.emptyText, { color: theme?.subText || "#64748b" }]}>{emptyText}</Text>
            </View>
          ) : (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {items.map((item, index) => {
                const value = getValue(item);
                const selected = String(value) === String(selectedValue);
                return (
                  <TouchableOpacity
                    key={String(value || index)}
                    activeOpacity={0.82}
                    style={[styles.row, { borderColor: theme?.border || "#e5e7eb", backgroundColor: selected ? "rgba(14,165,168,0.12)" : "transparent" }]}
                    onPress={() => onSelect?.(item, value)}
                  >
                    <MaterialCommunityIcons name={selected ? "check-circle" : icon} size={24} color={selected ? TEAL : theme?.subText || "#64748b"} />
                    <View style={styles.textBox}>
                      <Text style={[styles.label, { color: theme?.text || "#111827" }]} numberOfLines={1}>{getLabel(item)}</Text>
                      {getSubtitle ? <Text style={[styles.subtitle, { color: theme?.subText || "#64748b" }]} numberOfLines={1}>{getSubtitle(item)}</Text> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,23,42,0.45)" },
  sheet: { maxHeight: "72%", borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, padding: 18, paddingBottom: 26 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  title: { fontSize: 21, fontWeight: "900" },
  list: { maxHeight: 420 },
  row: { minHeight: 58, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, marginBottom: 10, flexDirection: "row", alignItems: "center" },
  textBox: { flex: 1, minWidth: 0, marginLeft: 12 },
  label: { fontSize: 15, fontWeight: "900" },
  subtitle: { marginTop: 2, fontSize: 12, fontWeight: "700" },
  emptyBox: { paddingVertical: 28, alignItems: "center", justifyContent: "center" },
  emptyText: { marginTop: 8, fontWeight: "800", textAlign: "center" },
});
