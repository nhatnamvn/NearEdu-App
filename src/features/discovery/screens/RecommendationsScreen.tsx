import { useColors } from "@/shared/theme/ThemeProvider";
import { makeStyles } from "@/shared/theme/ThemeProvider";
import { useMockServices } from "@/config/environment";
import { messageTutor } from "@/features/chat/navigation";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, EmptyState, ErrorState, IconButton, NoConnection, ScreenContainer, Skeleton } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { NeedSheet } from "../components/NeedSheet";
import { TutorCard } from "../components/TutorCard";
import { useRecommendations } from "../hooks/useRecommendations";
import { useOpenTutor, useRecommendationRequest } from "../providers/RecommendationProvider";

export default function RecommendationsScreen() {
  const s = useStyles();
  const colors = useColors();
  const router = useRouter();
  const { request, setRequest } = useRecommendationRequest();
  const openTutor = useOpenTutor(request?.center);
  const { loading, error, offline, items, retry } = useRecommendations(request);
  const [editing, edit] = useState(false);
  const back = () => router.canGoBack() ? router.back() : router.replace("/learner");
  const rows = items?.filter(row => row.tutor?.tutorId === row.tutorId);
  return <ScreenContainer padding={0}>
    <View style={s.header}>
      <IconButton accessibilityLabel="Quay lại" onPress={back}
        icon={<Ionicons name="arrow-back" size={spacing.lg} color={colors.text} />} />
      <Text accessibilityRole="header" style={s.title}>Kết quả gợi ý AI</Text>
      <Ionicons name="sparkles" size={18} color={colors.warning} />
      <View style={s.badge}><Text style={s.badgeLabel}>AI Match</Text></View>
    </View>
    <ScrollView contentContainerStyle={s.body}>
      {!request ? <Button title="Quay lại Khám phá" onPress={back} /> : <>
        <View style={s.request}>
          <Text style={s.description}><Text style={s.strong}>Yêu cầu của bạn: </Text>“{request.need}”</Text>
          <View style={s.actions}>
            {useMockServices() && <Text style={s.note}>AI mô phỏng</Text>}
            <Pressable accessibilityRole="button" style={s.edit} hitSlop={5} onPress={() => edit(true)}>
              <Ionicons name="create-outline" color={colors.primary} size={16} />
              <Text style={s.strong}>Chỉnh sửa</Text>
            </Pressable>
          </View>
        </View>
        {loading ? [1, 2].map(key => <Card key={key}>
          <Skeleton height={24} width="65%" /><Skeleton height={76} /><Skeleton height={42} />
        </Card>) : offline ? <NoConnection onRetry={retry} /> : error ? <ErrorState title="Không tải được gợi ý"
          description={error} onRetry={retry} /> : rows?.length ? <>
          <Text style={s.description}>Tìm thấy <Text style={s.bold}>{rows.length} gia sư</Text> phù hợp</Text>
          {rows.map(row => row.tutor && <TutorCard key={row.tutorId} tutor={row.tutor}
            subjectIds={row.subjectId ? [row.subjectId] : request.subjectIds} reasons={row.reasons}
            onMessage={messageTutor} onProfile={openTutor} />)}
        </> : <EmptyState title="Chưa có gợi ý phù hợp"
          icon={<Ionicons name="sparkles-outline" color={colors.aiAccent} size={32} />}
          description="Thử mô tả khác, chọn một nhu cầu mẫu hoặc quay lại để mở rộng bộ lọc."
          action={<Button title="Thay đổi nhu cầu" onPress={() => edit(true)} />} />}
        {editing && <NeedSheet initial={request.need} close={() => edit(false)} submit={need => {
          setRequest({ ...request, need });
          edit(false);
        }} />}
      </>}
    </ScrollView>
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, alignItems: "center",
    minHeight: spacing.xxl + spacing.sm, backgroundColor: colors.surface, borderBottomColor: colors.border, borderBottomWidth: 1 },
  title: { color: colors.navy, fontSize: typography.fontSize.lg, fontWeight: "700", flexShrink: 1 },
  badge: { marginLeft: "auto", backgroundColor: colors.aiAction, paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smPlus, borderRadius: radius.full },
  badgeLabel: { fontSize: typography.fontSize.xs, color: colors.white, fontWeight: "700" },
  body: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.lg },
  request: { borderColor: colors.primaryLight, borderWidth: 1, backgroundColor: colors.skyWash, padding: spacing.smPlus,
    borderRadius: radius.lg, gap: spacing.sm },
  description: { color: colors.navy, fontSize: typography.fontSize.sm, lineHeight: 20 },
  actions: { flexDirection: "row", alignItems: "center" },
  edit: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginLeft: "auto", minHeight: 30 },
  strong: { fontSize: typography.fontSize.sm, color: colors.primary, fontWeight: "700" },
  bold: { fontWeight: "700" },
  note: { color: colors.aiAccent, fontWeight: "600", fontSize: typography.fontSize.xs },
}));
