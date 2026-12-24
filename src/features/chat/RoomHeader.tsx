import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar, IconButton } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import type { ChatContext } from "@/types/domain";
import { scoreLabel } from "@/features/profile/account";
import { clock, dayLabel, peer, sessionPath } from "./chat";

export function RoomHeader({data,back}:{data?:ChatContext;back:()=>void}) {
  const s = useStyles();
  const colors = useColors();
  const {mode} = useActiveMode();
  const tutor = mode === "tutor";
  const other = data && peer(data,mode);
  const tutorId = other?.tutorId;
  const banner = data?.upcomingSession;
  const ink = tutor ? colors.white : colors.text;
  return <>
    <SafeAreaView edges={["top","left","right"]} style={tutor ? s.dark : s.light}>
      <View style={s.row}>
        <IconButton accessibilityLabel="Quay lại" onPress={back} style={[s.back,tutor && s.darkBack]}
          icon={<Ionicons name="arrow-back" size={20} color={ink} />} />
        {other && <Avatar size={38} light name={other.displayName} uri={other.avatarUrl} />}
        <View style={s.body}>
          <View style={s.nameRow}>
            <Text accessibilityRole="header" style={[s.name,{color:ink}]} numberOfLines={2}>{other?.displayName ?? "Tin nhắn"}</Text>
            {other?.verified && <Ionicons name="checkmark-circle" size={15} color={colors.primary} accessibilityLabel="Đã xác minh" />}
          </View>
          {!!data?.subjectName && <Text numberOfLines={1} style={[s.note,tutor && s.white]}>{data.subjectName}</Text>}
        </View>
        {tutor && other?.learnerReputation && <Text style={s.score}>Uy tín HV: {scoreLabel(other.learnerReputation.score)}</Text>}
        {!tutor && tutorId && <Pressable accessibilityRole="button" style={s.profile}
          onPress={()=>router.push({pathname:"/tutors/[tutorId]",params:{tutorId}})}>
          <Text style={s.link}>Xem hồ sơ</Text></Pressable>}
      </View>
    </SafeAreaView>
    {banner && banner.mode === mode && <Pressable accessibilityRole="button" style={s.banner}
      onPress={()=>router.push({pathname:sessionPath(mode),params:{sessionId:banner.sessionId}})}>
      <Ionicons name="calendar-outline" size={18} color={colors.primaryDark} />
      <Text style={s.lesson} numberOfLines={3}><Text style={s.strong}>{tutor ? "Lịch sắp dạy" : "Lịch sắp học"}: </Text>
        {clock(banner.startAt)} {dayLabel(banner.startAt)}{banner.locationLabel && " • " + banner.locationLabel}</Text>
      <Text style={s.link}>Chi tiết ›</Text>
    </Pressable>}
  </>;
}
const useStyles = makeStyles(colors => StyleSheet.create({
  dark:{backgroundColor:colors.secondaryAction},light:{backgroundColor:colors.surface},
  row:{flexDirection:"row",alignItems:"center",paddingHorizontal:spacing.smPlus,paddingVertical:spacing.sm,gap:spacing.sm},
  back:{borderWidth:1,borderColor:colors.border},darkBack:{borderColor:colors.white+"44",backgroundColor:colors.white+"18"},
  body:{flex:1,gap:2},nameRow:{flexDirection:"row",alignItems:"center",gap:3},
  name:{fontSize:typography.fontSize.sm,fontWeight:"700",flexShrink:1},
  note:{color:colors.textSecondary,fontSize:typography.fontSize.xs},white:{color: colors.onAction},
  score:{maxWidth:"32%",borderRadius:radius.md,padding:spacing.xs,backgroundColor:colors.white+"20",fontWeight:"600",fontSize:12,color:colors.white},
  profile:{minHeight:44,justifyContent:"center",maxWidth:"28%"},
  link:{color:colors.primaryDark,fontWeight:"700",fontSize:12,maxWidth:90},
  banner:{flexDirection:"row",alignItems:"center",gap:spacing.sm,padding:spacing.smPlus,backgroundColor:colors.skyWash},
  lesson:{flex:1,color:colors.navy,fontSize:13,lineHeight:19},strong:{fontWeight:"700"},
}));
