import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { messageTutor } from "@/features/chat/navigation";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Button, Card, EmptyState, ErrorState, Header, NoConnection, ScreenContainer, Skeleton } from "@/shared/components";
import { spacing } from "@/shared/theme";
import type { Coordinates } from "@/types/domain";
import { TutorDetailActions } from "../components/TutorDetailActions";
import { TutorIntroduction, TutorProfileHeader, TutorQuickStats } from "../components/TutorProfile";
import { TutorReviewSection } from "../components/TutorReviewSection";
import { TutorAvailabilitySection, TutorLocationSection } from "../components/TutorSections";
import { useTutorDetail } from "../hooks/useTutorDetail";
import { validTutorId } from "../utils/tutorDetail";

type Props = { tutorId?: string; center?: Coordinates; back: () => void; onBook: (id: string) => void };

export default function TutorDetailScreen({ tutorId, center, back, onBook }: Props) {
  const s = useStyles();
  const colors = useColors();
  return <ScreenContainer padding={0} backgroundColor={colors.surface}>
    <Header title="Hồ sơ gia sư" onBack={back} style={s.header} />
    {validTutorId(tutorId) ? <Detail key={tutorId} tutorId={tutorId} center={center} back={back} onBook={onBook} />
      : <Unavailable title="Mã gia sư không hợp lệ" back={back} />}
  </ScreenContainer>;
}

function Unavailable({ title, back }: { title: string; back: () => void }) {
  return <EmptyState variant="fullscreen" title={title} description="Hãy quay lại để chọn một gia sư khác."
    action={<Button title="Quay lại" onPress={back} />} />;
}

function Detail({ tutorId, center, back, onBook }: Props & { tutorId: string }) {
  const s = useStyles();
  const colors = useColors();
  const { data: profile, loading, error, retry, attempt } = useTutorDetail(tutorId, center);

  if (error) {
    switch (error.code) {
      case "NOT_FOUND": return <Unavailable title="Không tìm thấy gia sư" back={back} />;
      case "FORBIDDEN": return <Unavailable title="Hồ sơ không còn công khai" back={back} />;
      case "VALIDATION_ERROR": return <Unavailable title="Mã gia sư không hợp lệ" back={back} />;
      case "OFFLINE": return <NoConnection variant="fullscreen" onRetry={retry} />;
      default: return <ErrorState variant="fullscreen" title="Không tải được hồ sơ" description={error.message} onRetry={retry} />;
    }
  }
  if (!profile) return <View style={[s.body, s.loading]} accessibilityLabel="Đang tải hồ sơ">
    <Card style={s.placeholder}><Skeleton width={84} height={84} /><Skeleton width="65%" height={28} />
      <Skeleton width="48%" height={20} /></Card>
    <Skeleton height={66} /><Skeleton height={156} />
  </View>;

  return <>
    <ScrollView style={s.scroll} contentContainerStyle={s.body}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={retry} colors={[colors.primary]} />}>
      <TutorProfileHeader profile={profile} />
      <TutorQuickStats profile={profile} />
      <TutorIntroduction profile={profile} />
      <TutorAvailabilitySection key={"calendar-" + attempt} tutorId={tutorId} />
      <TutorLocationSection location={profile.location} />
      <TutorReviewSection key={"reviews-" + attempt} profile={profile} />
    </ScrollView>
    <TutorDetailActions profile={profile} onMessage={messageTutor} onBook={onBook} />
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.sm, minHeight: 56, borderBottomColor: colors.border, borderBottomWidth: 1 },
  body: { gap: spacing.md, padding: spacing.md },
  scroll: { backgroundColor: colors.background },
  loading: { flex: 1, backgroundColor: colors.background },
  placeholder: { alignItems: "center" },
}));
