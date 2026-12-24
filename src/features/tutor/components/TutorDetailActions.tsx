import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { bookingNotice } from "@/features/booking/utils/booking";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/shared/components";
import { spacing, typography } from "@/shared/theme";
import type { TutorPublicProfile } from "@/types/domain";

type Props = {
  profile: TutorPublicProfile;
  onMessage: (tutorId: string) => void;
  onBook: (tutorId: string) => void;
};

export function TutorDetailActions({ profile, onMessage, onBook }: Props) {
  const s = useStyles();
  const colors = useColors();
  const notice=bookingNotice(profile);
  return <View style={s.bar}>
    {!!notice && <Text style={{color:colors.warningDark,fontSize:typography.fontSize.sm}}>{notice}</Text>}
    {!profile.isSelf && <View style={{flexDirection:"row",gap:spacing.smPlus}}>
    <Button title="Nhắn tin" style={s.button} labelStyle={s.label} size="lg" variant="outline"
      leadingIcon={<Ionicons name="chatbubble-ellipses-outline" color={colors.primary} size={18} />}
      onPress={() => onMessage(profile.tutorId)} />
    <Button title="Đặt lịch" style={[s.button, s.book]} labelStyle={s.label} size="lg" disabled={!profile.canBook}
      leadingIcon={<Ionicons name="calendar-outline" color={colors.white} size={18} />}
      onPress={() => onBook(profile.tutorId)} />
    </View>}
  </View>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  bar: { gap: spacing.smPlus, backgroundColor: colors.surface,
    paddingHorizontal: spacing.md, paddingVertical: spacing.smPlus, borderTopWidth: 1, borderColor: colors.border },
  button: { flex: 1, paddingHorizontal: spacing.sm },
  book: { flex: 1.1 },
  label: { fontSize: typography.fontSize.sm },
}));
