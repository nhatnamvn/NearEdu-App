import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { StyleSheet, Text, View } from "react-native";
import { Card, Column, Divider, Row, SectionHeader } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";

type PaletteGroup = [string, [keyof import("@/shared/theme/colors").Palette, string][]];

const groups: PaletteGroup[] = [
  ["Nhận diện", [
    ["primary", "Màu chính"],
    ["navy", "Tutor Navy"],
    ["skyWash", "Sky Wash"],
    ["aiAccent", "AI Accent"],
  ]],
  ["Nền và chữ", [
    ["background", "Nền màn hình"],
    ["surface", "Nền thẻ"],
    ["border", "Đường viền"],
    ["text", "Chữ chính"],
    ["textSecondary", "Chữ phụ"],
    ["overlay", "Lớp phủ hộp thoại"],
  ]],
  ["Trạng thái", [
    ["success", "Thành công"],
    ["warning", "Cảnh báo"],
    ["error", "Nguy hiểm"],
  ]],
];

export function ColorPalettePreview() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Card>
      <SectionHeader title="Bảng màu" />
      {groups.map(([title, tokens]) => (
        <Column key={title} gap={spacing.md}>
          <Divider />
          <Text accessibilityRole="header" style={styles.group}>{title}</Text>
          {tokens.map(([token, description]) => (
            <Row key={token} gap={spacing.md}>
              <View style={[styles.swatch, { backgroundColor: colors[token] }]} />
              <Column style={styles.details} gap={spacing.xs}>
                <Text selectable style={styles.name}>colors.{token}</Text>
                <Text selectable style={styles.value}>{colors[token]}</Text>
                <Text style={styles.description}>{description}</Text>
              </Column>
            </Row>
          ))}
        </Column>
      ))}
    </Card>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  group: { color: colors.primary, fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold },
  swatch: {
    width: spacing.xxl, height: spacing.xxl, borderRadius: radius.md,
    borderColor: colors.border, borderWidth: 1,
  },
  details: { flex: 1 },
  name: { color: colors.text, fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.semibold },
  value: { fontFamily: typography.fontFamily.numeric, color: colors.textSecondary, fontSize: typography.fontSize.sm },
  description: { color: colors.text, fontSize: typography.fontSize.sm },
}));
