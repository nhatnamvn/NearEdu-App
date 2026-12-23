import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { useEffect, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BackHandler, StyleSheet, Text } from "react-native";
import {
  Avatar, Badge, Button, Card, Checkbox, Column, ConfirmDialog, Divider,
  Header, IconButton, Input, KeyboardContainer, Modal,
  PasswordInput, RadioButton, Row, ScreenContainer, SearchInput, SectionHeader, SettingRow, Switch,
  type BadgeVariant, type ButtonVariant,
} from "@/shared/components";
import { radius, shadows, spacing, typography } from "@/shared/theme";
import { ColorPalettePreview } from "./ColorPalettePreview";
import { StatesPreview } from "./StatesPreview";

import { OverlayPreview } from "./OverlayPreview";
import { ControlsPreview } from "./ControlsPreview";
import { PermissionPreview } from "./PermissionPreview";

const previews = [
  { title: "Toast, bảng dưới và ảnh", icon: "layers-outline", Screen: OverlayPreview },
  { title: "Điều khiển và tìm kiếm", icon: "options-outline", Screen: ControlsPreview },
  { title: "Quyền thiết bị", icon: "shield-checkmark-outline", Screen: PermissionPreview },
] as const;

const buttonVariants: ButtonVariant[] = ["primary", "secondary", "outline", "ghost", "danger"];
const badgeVariants: BadgeVariant[] = ["neutral", "primary", "success", "warning", "danger"];

function TokensPreview() {
  const styles = useStyles();
  return (
    <Card>
      <SectionHeader title="Kiểu chữ" />
      <Column gap={spacing.sm}>
        <Text style={styles.heading}>Tiếng Việt dễ đọc</Text>
        <Text style={styles.body}>Buổi sáng, nắng nhẹ trải trên những mái ngói nghiêng bên bờ sông.</Text>
        <Text style={styles.number}>0123456789 · 1.234,56</Text>
      </Column>
      <Divider />
      <SectionHeader title="Khoảng cách" />
      <Row gap={spacing.sm} style={styles.wrap}>
        {Object.values(spacing).map((size) => (
          <Column key={size} gap={spacing.xs}>
            <Text style={styles.number}>{size}</Text>
            <Row style={[styles.measure, { width: size }]} />
          </Column>
        ))}
      </Row>
      <SectionHeader title="Bo góc" />
      <Row gap={spacing.sm} style={styles.wrap}>
        {([["Nút", radius.lg], ["Thẻ", radius.xl], ["Bảng dưới", radius.xxl], ["Nhãn", radius.full]] as const).map(([label, value]) => (
          <Column key={label} style={[styles.sample, { borderRadius: value }]}>
            <Text style={styles.number}>{label} {value === radius.full ? "pill" : value}</Text>
          </Column>
        ))}
      </Row>
    </Card>
  );
}

function ActionsPreview() {
  const styles = useStyles();
  const colors = useColors();
  const [presses, setPresses] = useState(0);
  return (
    <Card>
      <SectionHeader title="Nút bấm" action={<Text accessibilityLiveRegion="polite" style={styles.detail}>{presses} lần nhấn</Text>} />
      <Row gap={spacing.sm} style={styles.wrap}>
        {buttonVariants.map((variant) => (
          <Button key={variant} title={variant} variant={variant} onPress={() => setPresses((count) => count + 1)} />
        ))}
      </Row>
      <Divider />
      <Row gap={spacing.sm} style={styles.wrap}>
        {(["sm", "md", "lg"] as const).map((size) => (
          <Button key={size} size={size} title={size} variant="outline" onPress={() => setPresses((count) => count + 1)} />
        ))}
      </Row>
      <Row gap={spacing.sm} style={styles.wrap}>
        <Button title="Thêm" leadingIcon={<Ionicons name="add" size={spacing.mdPlus} color={colors.white} />}
          onPress={() => setPresses((count) => count + 1)} />
        <Button loading title="Đang lưu" onPress={() => setPresses((count) => count + 1)} />
        <Button disabled title="Đã khóa" onPress={() => setPresses((count) => count + 1)} />
      </Row>
    </Card>
  );
}

function FormPreview() {
  const styles = useStyles();
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const [locked, setLocked] = useState(false);
  const [choice, setChoice] = useState("A");
  return (
    <Card>
      <SectionHeader title="Biểu mẫu" />
      <Row gap={spacing.md} style={styles.spread}>
        <Text style={styles.body}>Khóa nhập liệu</Text>
        <Switch accessibilityLabel="Khóa nhập liệu" value={locked} onValueChange={setLocked} />
      </Row>
      <Input
        label="Văn bản" value={text} onChangeText={setText} disabled={locked}
        placeholder="Nhập ít nhất 2 ký tự"
        error={text.length === 1 ? "Cần ít nhất 2 ký tự." : undefined}
      />
      <Input label="Nhiều dòng" multiline textAlignVertical="top" style={styles.multiline} disabled={locked} />
      <PasswordInput disabled={locked} />
      <SearchInput label="Tìm kiếm" disabled={locked} />
      <Divider />
      <Checkbox label="Bật tùy chọn" checked={checked} disabled={locked} onValueChange={setChecked} />
      <Row accessibilityRole="radiogroup" accessibilityLabel="Chọn một phương án" style={styles.wrap} gap={spacing.lg}>
        {["A", "B"].map((option) => (
          <RadioButton key={option} selected={choice === option} label={`Phương án ${option}`}
            disabled={locked} onPress={() => setChoice(option)} />
        ))}
      </Row>
    </Card>
  );
}

export function UIShowcaseScreen({ onBack, componentsOnly = false }: {
  onBack: () => void;
  componentsOnly?: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  const [dialog, setDialog] = useState<"info" | "confirm" | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [preview, setPreview] = useState<typeof previews[number] | null>(null);
  useEffect(() => {
    if (!preview) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      setPreview(null);
      return true;
    });
    return () => listener.remove();
  }, [preview]);

  const menu = (
    <Card>
      <SectionHeader title="Thành phần tương tác" />
      <Column>
        {previews.map(item => (
          <SettingRow key={item.title} icon={item.icon} title={item.title} onPress={() => setPreview(item)} />
        ))}
      </Column>
    </Card>
  );
  if (preview) {
    return (
      <KeyboardContainer key={preview.title}>
        <ScreenContainer scroll contentContainerStyle={styles.page}>
          <Header title={preview.title} onBack={() => setPreview(null)} />
          <preview.Screen />
        </ScreenContainer>
      </KeyboardContainer>
    );
  }
  return (
    <KeyboardContainer>
      <ScreenContainer scroll contentContainerStyle={styles.page}>
        <Header title={componentsOnly ? "Shared Components" : "NearEdu UI Showcase"} onBack={onBack} />
        {componentsOnly ? menu : (
          <>
            <Card style={styles.identity}>
              <Row gap={spacing.md}>
                <Avatar name="Near Edu" size={spacing.xxl} style={styles.brandAvatar} />
                <Column gap={spacing.xs} style={styles.flexible}>
                  <Text style={styles.brand}>NearEdu</Text>
                  <Text style={styles.caption}>Thư viện giao diện</Text>
                </Column>
                <IconButton
                  accessibilityLabel="Thông tin bộ component"
                  onPress={() => setDialog("info")}
                  icon={<Ionicons name="information-circle-outline" size={spacing.lg} color={colors.white} />}
                />
              </Row>
            </Card>
            {menu}
            <TokensPreview />
            <ActionsPreview />
            <Card>
              <SectionHeader title="Nhãn trạng thái" />
              <Row gap={spacing.sm} style={styles.wrap}>
                {badgeVariants.map((variant) => <Badge key={variant} variant={variant} label={variant} />)}
              </Row>
            </Card>
            <FormPreview />
            <Card>
              <SectionHeader title="Hộp thoại" />
              <Row gap={spacing.sm} style={styles.wrap}>
                <Button title="Mở thông tin" variant="outline" onPress={() => setDialog("info")} />
                <Button title="Mở xác nhận" onPress={() => setDialog("confirm")} />
              </Row>
              {!!confirmation && <Text accessibilityLiveRegion="polite" style={styles.detail}>{confirmation}</Text>}
            </Card>
            <StatesPreview />
            <ColorPalettePreview />
          </>
        )}
        <Modal visible={dialog === "info"} title="Thông tin bộ component" onClose={() => setDialog(null)}>
          <Text style={styles.body}>Các component dùng chung được export từ @/shared/components.</Text>
        </Modal>
        <ConfirmDialog
          visible={dialog === "confirm"} title="Xác nhận thao tác?" message="Bạn muốn hoàn tất thao tác mẫu này?"
          onCancel={() => { setDialog(null); setConfirmation("Đã hủy thao tác."); }}
          onConfirm={() => { setDialog(null); setConfirmation("Đã xác nhận thao tác."); }}
        />
      </ScreenContainer>
    </KeyboardContainer>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  page: { width: "100%", maxWidth: 760, alignSelf: "center", gap: spacing.md, paddingBottom: spacing.xxl },
  wrap: { flexWrap: "wrap" },
  spread: { justifyContent: "space-between" },
  flexible: { flex: 1 },
  identity: { ...shadows.card, backgroundColor: colors.secondaryAction, borderColor: colors.secondary },
  brandAvatar: { backgroundColor: colors.primaryAction },
  brand: { color: colors.white, fontSize: typography.fontSize.xl, fontWeight: typography.fontWeight.bold },
  caption: { color: colors.white, fontSize: typography.fontSize.sm },
  detail: { flexShrink: 1, color: colors.textSecondary, fontSize: typography.fontSize.sm },
  body: { fontFamily: typography.fontFamily.body, flexShrink: 1, color: colors.text, fontSize: typography.fontSize.md },
  multiline: { minHeight: spacing.xxl * 2 },
  number: { fontFamily: typography.fontFamily.numeric, color: colors.navy, fontSize: typography.fontSize.md },
  heading: { fontFamily: typography.fontFamily.heading, color: colors.navy, fontSize: typography.fontSize.xl, fontWeight: typography.fontWeight.bold },
  sample: { backgroundColor: colors.skyWash, padding: spacing.sm, alignItems: "center" },
  measure: { backgroundColor: colors.primaryAction, height: spacing.xs, borderRadius: radius.full },
}));
