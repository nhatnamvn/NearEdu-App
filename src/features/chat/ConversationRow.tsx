import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "@/shared/components";
import { spacing, radius, typography } from "@/shared/theme";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import type { Conversation } from "@/types/domain";
import { badge, clock, dayLabel, peer, preview } from "./chat";

export function ConversationRow({ item, open }: { item: Conversation; open: () => void }) {
  const s = useStyles();
  const colors = useColors();
  const { mode } = useActiveMode();
  const other = peer(item,mode);
  const unread = item.unreadCount > 0;
  const day = item.lastMessageAt && dayLabel(item.lastMessageAt);
  return <Pressable accessibilityRole="button" onPress={open} style={({pressed}) => [s.item, pressed && s.pressed]}>
    <Avatar size={48} light name={other.displayName} uri={other.avatarUrl} />
    <View style={s.body}>
      <View style={s.row}>
        <Text style={[s.name, unread && s.bold]} numberOfLines={1}>{other.displayName}</Text>
        {mode === "learner" && other.verified && <Ionicons name="checkmark-circle" accessibilityLabel="Đã xác minh" color={colors.primary} size={16} />}
        <View style={s.fill} />
        {item.lastMessageAt && <Text style={[s.small, unread && s.blue]}>{day === "Hôm nay" ? clock(item.lastMessageAt) : day}</Text>}
      </View>
      {(mode === "tutor" || !!item.subjectName) && (
        <Text style={s.small} numberOfLines={1}>
          {mode === "tutor" ? `Học viên${item.subjectName ? ` · ${item.subjectName}` : ""}` : item.subjectName}
        </Text>
      )}
      <View style={s.row}>
        <Text style={[s.fill,s.preview,unread && s.bold]} numberOfLines={1}>{preview(item,mode)}</Text>
        {unread && <Text style={s.badge} accessibilityLabel={item.unreadCount + " tin chưa đọc"}>{badge(item.unreadCount)}</Text>}
      </View>
    </View>
  </Pressable>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  item:{ flexDirection:"row", alignItems:"center", gap:spacing.smPlus, padding:spacing.md, backgroundColor:colors.surface,
    borderBottomWidth:StyleSheet.hairlineWidth, borderColor:colors.border },
  pressed:{ backgroundColor:colors.skyWash },
  body:{ flex:1, gap:spacing.xs },
  row:{ flexDirection:"row",alignItems:"center",gap:spacing.xs },
  fill:{ flex:1 },
  name:{ flexShrink:1, fontSize:typography.fontSize.md, fontWeight:"600", color:colors.text },
  small:{ fontSize:typography.fontSize.xs, color:colors.textSecondary },
  blue:{ color:colors.primaryDark, fontWeight:"600" },
  preview:{ fontSize:typography.fontSize.sm, color:colors.textSecondary },
  bold:{ fontWeight:"700",color:colors.text },
  badge:{ minWidth:21, lineHeight:21, paddingHorizontal:5, textAlign:"center", fontWeight:"700",
    fontSize:typography.fontSize.xs, color:colors.white, backgroundColor:colors.primaryAction, borderRadius:radius.full },
}));
