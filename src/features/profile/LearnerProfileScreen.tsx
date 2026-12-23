import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ProfileMenu, ProfileReputation } from "./ProfileSections";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { Avatar, Card, ErrorState, Header, Loading, ScreenContainer } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { RoleSwitchAction } from "./RoleSwitchAction";
import { useCurrentProfile } from "./useCurrentProfile";

export default function LearnerProfileScreen() {
  const s = useStyles();
  const colors = useColors();
  const { data, loading, refresh, error } = useCurrentProfile(true);
  const account = data?.account;
  return <>
    <Header mode="learner" title="Hồ sơ cá nhân" style={s.header} actions={
      <NotificationBell />
    } />
    <ScreenContainer edges={["left","right"]} padding={spacing.md} scroll contentContainerStyle={s.content}
      scrollViewProps={{ refreshControl: <RefreshControl refreshing={loading && !!account} onRefresh={refresh}
        colors={[colors.primary]} tintColor={colors.primary} /> }}>
      {account ? <>
        <Card style={s.card}>
          <View style={s.row}>
            <Avatar light name={account.fullName} uri={account.avatarUrl} />
            <View style={s.identity}>
              <View style={s.nameRow}>
                <Text style={s.name}>{account.fullName}</Text>
                <Text style={s.role}>Học viên</Text>
              </View>
              <Text style={s.note}>{account.email} • {account.phone.replace(/ /g, "\u00a0")}</Text>
            </View>
          </View>
          {data.learnerReputation && <ProfileReputation score={data.learnerReputation} />}
        </Card>
        <ProfileMenu />
        <RoleSwitchAction userId={account.id} />
      </> : loading ? <Loading label="Đang tải hồ sơ…" /> :
        <ErrorState title="Không thể mở hồ sơ" description={error} onRetry={refresh} />}
      <LogoutButton />
      <Text style={s.privacy}><Ionicons name="lock-closed-outline" size={13} /> Chỉ đọc GPS khi tìm gia sư và điểm danh vào, ra.</Text>
    </ScreenContainer>
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.md, minHeight: 66, borderBottomWidth: 1, borderColor: colors.border },
  content: { gap: spacing.smPlus, paddingVertical: spacing.smPlus },
  card: { padding: spacing.smPlus, gap: spacing.smPlus, borderRadius: radius.lg },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.smPlus },
  identity: { flex: 1, gap: spacing.xs },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { fontSize: typography.fontSize.md, fontWeight: "700", color: colors.text, flexShrink: 1 },
  role: { fontSize: typography.fontSize.xs, fontWeight: "600", color: colors.primaryDark, backgroundColor: colors.skyWash,
    paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.full },
  note: { fontSize: typography.fontSize.xs, lineHeight: 17, color: colors.textSecondary },
  privacy: { textAlign: "center", fontSize: typography.fontSize.xs, lineHeight: 18, color: colors.textSecondary },
}));
