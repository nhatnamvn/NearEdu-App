import Ionicons from "@expo/vector-icons/Ionicons";
import Constants from "expo-constants";
import { router } from "expo-router";
import type { PropsWithChildren } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { ReminderSwitch } from "@/features/notifications/ReminderSwitch";
import { Header, ScreenContainer, SettingRow } from "@/shared/components";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import { makeStyles, useColors, useDeviceTheme } from "@/shared/theme/ThemeProvider";
import { about, privacy, terms, type Article } from "./content";

const version = Constants.expoConfig?.version ?? "Chưa xác định";
const choices = [
  ["system", "Theo hệ thống", "phone-portrait-outline"],
  ["light", "Sáng", "sunny-outline"],
  ["dark", "Tối", "moon-outline"],
] as const;

function Page({ title, children, article }: PropsWithChildren<{ title: string; article?: boolean }>) {
  const { mode } = useActiveMode();
  const s = useStyles();
  function back() {
    if (router.canGoBack()) router.back();
    else if (article) router.replace("/settings");
    else router.replace(mode === "tutor" ? "/tutor/profile" : "/learner/profile");
  }
  return <>
    <Header title={title} mode={mode} onBack={back} />
    <ScreenContainer edges={["bottom", "left", "right"]} padding={16} scroll contentContainerStyle={s.content}>
      {children}
    </ScreenContainer>
  </>;
}

export function SettingsScreen() {
  const s = useStyles();
  const c = useColors();
  const { preference, select, error } = useDeviceTheme();
  return <Page title="Cài đặt">
    <Text accessibilityRole="header" style={s.heading}>Giao diện</Text>
    <View style={s.group} accessibilityRole="radiogroup">
      {choices.map(([key, label, icon]) => {
        const checked = key === preference;
        return <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked }}
          onPress={() => select(key)} style={({ pressed }) => [s.row, (checked || pressed) && s.selected]}>
          <Ionicons name={icon} size={21} color={checked ? c.link : c.icon} />
          <Text style={[s.label, checked && s.active]}>{label}</Text>
          <Ionicons name={checked ? "radio-button-on" : "radio-button-off"} size={21} color={checked ? c.link : c.icon} />
        </Pressable>;
      })}
      {!!error && <Text accessibilityLiveRegion="polite" style={s.help}>{error === "read"
        ? "Chưa đọc được giao diện đã lưu. Đang theo hệ thống."
        : "Chưa lưu được trên thiết bị. Chạm lại lựa chọn để thử lưu."}</Text>}
    </View>
    <Text accessibilityRole="header" style={s.heading}>Thông báo</Text>
    <View style={s.group}>
      <ReminderSwitch />
      <Text style={s.help}>Nhắc bạn check-in và check-out theo lịch học hoặc lịch dạy của tài khoản này.</Text>
    </View>
    <Text accessibilityRole="header" style={s.heading}>Thông tin ứng dụng</Text>
    <View style={[s.group, s.info]}>
      <SettingRow icon="information-circle-outline" title={about.title} divider onPress={() => router.push("/settings/about")} />
      <SettingRow icon="shield-checkmark-outline" title={privacy.title} divider onPress={() => router.push("/settings/privacy")} />
      <SettingRow icon="document-text-outline" title={terms.title} divider onPress={() => router.push("/settings/terms")} />
      <SettingRow icon="layers-outline" title="Phiên bản ứng dụng" value={version} />
    </View>
  </Page>;
}

function Document({ article }: { article: Article }) {
  const s = useStyles();
  return <Page title={article.title} article>
    {article === about && <View style={s.brand}>
      <Image source={require("../../../assets/auth/nearedu.png")} style={s.logo} resizeMode="contain" />
      <Text style={s.name}>NearEdu</Text>
      <Text style={s.secondary}>Phiên bản {version}</Text>
    </View>}
    <Text style={s.note}>{article.note}</Text>
    {article.sections.map(({ heading, paragraphs, items }, i) => <View key={heading} style={s.section}>
      <Text accessibilityRole="header" style={s.title}>{article !== about && (i + 1) + ". "}{heading}</Text>
      {paragraphs.map(p => <Text key={p} style={s.body}>{p}</Text>)}
      {items?.map(item => <View key={item} style={s.bullet}>
        <Text style={s.active}>•</Text><Text style={[s.body, s.flex]}>{item}</Text>
      </View>)}
    </View>)}
    {article === about && <Text style={s.secondary}>© 2026 NearEdu</Text>}
  </Page>;
}

export function AboutScreen() { return <Document article={about} />; }
export function PrivacyScreen() { return <Document article={privacy} />; }
export function TermsScreen() { return <Document article={terms} />; }

const useStyles = makeStyles(c => StyleSheet.create({
  content: { gap: 10, paddingBottom: 32 },
  heading: { color: c.navy, fontSize: 16, fontWeight: "700", marginTop: 6 },
  group: { backgroundColor: c.card, padding: 5, borderRadius: 18, borderWidth: 1, borderColor: c.border },
  row: { minHeight: 48, padding: 12, gap: 12, flexDirection: "row", alignItems: "center", borderRadius: 13 },
  selected: { backgroundColor: c.selected },
  label: { flex: 1, color: c.text, fontSize: 16 },
  active: { color: c.link, fontWeight: "700" },
  info: { paddingHorizontal: 14 },
  help: { color: c.textSecondary, fontSize: 14, lineHeight: 21, marginHorizontal: 12, marginBottom: 10 },
  note: { color: c.navy, backgroundColor: c.skyWash, padding: 14, borderRadius: 14, fontSize: 15, lineHeight: 23 },
  section: { gap: 8, paddingVertical: 6 },
  title: { fontSize: 18, fontWeight: "700", color: c.text },
  body: { color: c.text, fontSize: 16, lineHeight: 25 },
  secondary: { color: c.textSecondary, textAlign: "center", fontSize: 14 },
  flex: { flex: 1 },
  bullet: { flexDirection: "row", gap: 10, alignItems: "baseline" },
  brand: { alignItems: "center", gap: 6, paddingVertical: 12 },
  logo: { width: 76, height: 76, borderRadius: 18 },
  name: { fontSize: 26, color: c.navy, fontWeight: "800" },
}));
