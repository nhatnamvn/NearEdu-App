import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { Rating } from "@/features/tutor/components/TutorProfile";
import { Avatar, Card, ErrorState, Header, Loading, ScreenContainer } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { ProfileMenu, ProfileReputation } from "./ProfileSections";
import { RoleSwitchAction } from "./RoleSwitchAction";
import type { TutorProfileData } from "./tutorProfile";
import { useTutorProfile } from "./useTutorProfile";

function Identity({ account, tutor, verification }: TutorProfileData) {
  const s = useStyles();
  const colors = useColors();
  const verified = verification?.status === "approved";
  const pending = verification?.status === "pending";
  const rejected = verification?.status === "rejected";
  return <Card style={s.card}>
    <View style={s.row}>
      <Avatar size={68} name={account.fullName} uri={account.avatarUrl} />
      <View style={s.identity}>
        <View style={s.nameRow}>
          <Text style={s.name}>{account.fullName}</Text>
          {verified && <Ionicons accessibilityLabel="Đã xác minh" name="checkmark-circle" size={19} color={colors.success} />}
        </View>
        <View style={s.meta}>
          {tutor && <Rating value={tutor} />}
          <Text style={s.role}>Gia sư</Text>
        </View>
        {!!tutor?.school && <Text style={s.note}>{[tutor.school,tutor.major].filter(Boolean).join(" • ")}</Text>}
      </View>
    </View>
    {tutor?.activatedAt && <View style={s.stats}>
      <Ionicons name="book-outline" size={17} color={colors.navy} />
      <Text style={s.stat}>{tutor.completedSessionCount} buổi đã dạy</Text>
      {pending && <Text style={s.warning}>Đã gửi minh chứng · Chờ duyệt</Text>}
    </View>}
    {(!tutor?.activatedAt || !verified) && <View>
      {rejected && <Text style={s.warning}>Chưa được duyệt. {verification.rejectionReason}</Text>}
      <Pressable accessibilityRole="button" style={s.action} onPress={() =>
        router.push(tutor?.activatedAt ? "/tutor-setup?section=verification" : "/tutor-setup")
      }>
        <Text style={s.link}>{!tutor?.activatedAt ? "Hoàn thiện hồ sơ gia sư" :
          pending ? "Xem minh chứng đang chờ duyệt" :
          rejected ? "Gửi lại minh chứng" : "Chưa xác minh · Gửi minh chứng"}</Text>
        <Ionicons name="chevron-forward" color={colors.primary} size={18} />
      </Pressable>
    </View>}
  </Card>;
}

export default function TutorProfileScreen() {
  const s = useStyles();
  const colors = useColors();
  const { data, loading, error, refresh } = useTutorProfile();
  return <>
    <Header mode="tutor" title="Hồ sơ gia sư" style={s.header} actions={
      <NotificationBell />
    } />
    <ScreenContainer edges={["left","right"]} padding={spacing.md} scroll contentContainerStyle={s.content}
      scrollViewProps={{ refreshControl: <RefreshControl refreshing={loading && !!data} onRefresh={refresh}
        colors={[colors.navy]} tintColor={colors.navy} /> }}>
      {data ? <>
        <Identity {...data} />
        {data.tutor?.tutorReputation && <ProfileReputation score={data.tutor.tutorReputation} />}
        <ProfileMenu tutor />
        <RoleSwitchAction userId={data.account.id} />
        <LogoutButton />
        <Text style={[s.note,s.privacy]}><Ionicons name="lock-closed-outline" size={13} /> GPS chỉ được dùng khi tìm gia sư, chọn khu vực hoặc điểm danh.</Text>
      </> : loading ? <Loading label="Đang tải hồ sơ…" /> : <>
        <ErrorState title="Không thể mở hồ sơ" description={error} onRetry={refresh} />
        <RoleSwitchAction />
        <LogoutButton />
      </>}
    </ScreenContainer>
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.md, minHeight: 64 },
  content: { gap: spacing.smPlus, paddingVertical: spacing.md },
  card: { padding: spacing.md, gap: spacing.smPlus, borderRadius: radius.lg },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.smPlus },
  identity: { flex: 1, gap: spacing.xs },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  name: { flexShrink: 1, color: colors.navy, fontWeight: "700", fontSize: typography.fontSize.lg },
  meta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm },
  role: { color: colors.navy, fontSize: typography.fontSize.xs, fontWeight: "600", backgroundColor: colors.skyWash,
    borderRadius: radius.full, paddingVertical: 3, paddingHorizontal: spacing.sm },
  note: { color: colors.textSecondary, fontSize: typography.fontSize.xs, lineHeight: 18 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center",
    paddingTop: spacing.smPlus, borderTopWidth: 1, borderColor: colors.border },
  stat: { color: colors.navy, fontSize: typography.fontSize.sm, fontWeight: "600" },
  warning: { color: colors.warningDark, fontSize: typography.fontSize.xs },
  action: { flexDirection: "row", alignItems: "center", minHeight: 44 },
  link: { flex: 1, color: colors.primaryDark, fontWeight: "600" },
  privacy: { textAlign: "center" },
}));
