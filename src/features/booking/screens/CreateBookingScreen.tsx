import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { useCallback, useState } from "react";
import { BackHandler, Keyboard, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Header, Input, KeyboardContainer, NoConnection,
  ScreenContainer, Skeleton } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import type { Coordinates } from "@/types/domain";
import { validTutorId } from "@/features/tutor/utils/tutorDetail";
import { BookingLocationField } from "../components/BookingLocationField";
import { BookingSchedule, BookingSubjectPicker, BookingTutorSummary } from "../components/BookingPickers";
import { bookingNotice } from "../utils/booking";
import { BookingBottomActions, BookingConfirmSheet, BookingPriceSummary, BookingSuccessState } from "../components/BookingSummary";
import { useBookingForm, type BookingForm } from "../hooks/useBookingForm";

type Props = { tutorId: string; subjectId?: string; calendar: (bookingId: string) => void; camera?: Coordinates; back: () => void; home: () => void };

export default function CreateBookingScreen(props: Props) {
  if (!validTutorId(props.tutorId)) return <ScreenContainer>
    <Header title="Đặt lịch học" onBack={props.back} />
    <Unavailable title="Mã gia sư không hợp lệ" back={props.back} />
  </ScreenContainer>;
  return <Booking key={props.tutorId} {...props} />;
}

function Booking({ tutorId, subjectId, camera, back, home, calendar }: Props) {
  const s = useStyles();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const model = useBookingForm(tutorId, subjectId);
  const { dirty, created, sending, profile, tutor } = model;
  const [discard, setDiscard] = useState(false);
  const leave = useCallback(() => {
    if (created) return home();
    if (sending) return;
    Keyboard.dismiss();
    if (dirty) setDiscard(true);
    else back();
  }, [created, home, sending, dirty, back]);
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { leave(); return true; });
    return () => listener.remove();
  }, [leave]));

  if (created) return <ScreenContainer scroll padding={0}>
    <BookingSuccessState model={model} home={home} calendar={() => calendar(created.id)} />
  </ScreenContainer>;
  return <ScreenContainer padding={0} backgroundColor={colors.surface}>
    <Header title="Đặt lịch học" onBack={leave} style={s.header} />
    {tutor.error ? <BookingFailure model={model} back={leave} /> :
      !profile ? <View style={s.body}><Skeleton height={96} /><Skeleton height={130} /><Skeleton height={220} /></View> :
      profile.isSelf || !profile.canBook ? <Unavailable title={bookingNotice(profile)!} back={leave} /> :
      <KeyboardContainer keyboardVerticalOffset={insets.top}>
        <ScrollView style={s.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentContainerStyle={s.body}>
          <BookingTutorSummary profile={profile} />
          <View style={s.section}>
            <Text style={s.title}>Chọn môn học</Text>
            {model.subjectUnavailable && <Text style={s.warning}>Gia sư không còn dạy môn trước đây. Hãy chọn môn khác.</Text>}
            <BookingSubjectPicker model={model} />
          </View>
          <BookingSchedule model={model} />
          <Card style={s.section}>
            <Text style={s.title}>Địa điểm hẹn học</Text>
            <BookingLocationField model={model} camera={camera ?? profile.location?.approximatePoint} />
          </Card>
          <Input multiline label="Ghi chú cho gia sư" textAlignVertical="top" style={s.note}
            placeholder="Bạn muốn gia sư hỗ trợ nội dung gì?" value={model.draft.note}
            onChangeText={note => model.update({ note })} />
          <BookingPriceSummary model={model} />
          {!!model.notice && <Text accessibilityRole="alert" style={s.warning}>{model.notice}</Text>}
        </ScrollView>
        <BookingBottomActions model={model} />
        {model.confirm && <BookingConfirmSheet model={model} />}
      </KeyboardContainer>}
    {discard && <ConfirmDialog visible title="Hủy thao tác đặt lịch?" message="Các thông tin bạn vừa nhập sẽ bị xóa."
      cancelLabel="Ở lại" confirmLabel="Rời đi" destructive onCancel={() => setDiscard(false)}
      onConfirm={() => { setDiscard(false); back(); }} />}
  </ScreenContainer>;
}

function BookingFailure({ model, back }: { model: BookingForm; back: () => void }) {
  const { error, retry } = model.tutor;
  switch (error?.code) {
    case "NOT_FOUND": return <Unavailable title="Không tìm thấy gia sư" back={back} />;
    case "VALIDATION_ERROR": return <Unavailable title="Mã gia sư không hợp lệ" back={back} />;
    case "FORBIDDEN": return <Unavailable title="Gia sư hiện không nhận lớp" back={back} />;
    case "OFFLINE": return <NoConnection variant="fullscreen" onRetry={retry} />;
    default: return <ErrorState variant="fullscreen" title="Không tải được hồ sơ" description={error?.message} onRetry={retry} />;
  }
}

function Unavailable({ title, back }: { title: string; back: () => void }) {
  return <EmptyState variant="fullscreen" title={title} description="Vui lòng quay lại và kiểm tra thông tin."
    action={<Button title="Quay lại" onPress={back} />} />;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header: { paddingHorizontal: spacing.sm, minHeight: 56, borderBottomColor: colors.border, borderBottomWidth: 1 },
  body: { gap: spacing.mdPlus, padding: spacing.md, paddingBottom: spacing.lg },
  scroll: { backgroundColor: colors.background },
  section: { gap: spacing.smPlus },
  title: { fontSize: typography.fontSize.md, color: colors.text, fontWeight: "700" },
  note: { minHeight: 96, maxHeight: 156, paddingTop: spacing.smPlus },
  warning: { fontSize: typography.fontSize.sm, color: colors.warningDark, lineHeight: 20 },
}));
