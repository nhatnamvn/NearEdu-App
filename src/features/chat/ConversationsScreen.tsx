import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { useKeyboardHeight } from "./useKeyboardHeight";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ActivityIndicator, FlatList, StyleSheet, TextInput, View } from "react-native";
import { EmptyState, ErrorState, Header, IconButton, Loading, ScreenContainer } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { useConversations } from "./useConversations";
import { ConversationRow } from "./ConversationRow";
import { openChat } from "./navigation";

export default function ConversationsScreen() {
  const s = useStyles();
  const colors = useColors();
  const m = useConversations();
  const height = useKeyboardHeight();
  const tutor = m.mode === "tutor";
  const searching = !!m.query.trim();
  return <ScreenContainer style={{maxHeight:height}} edges={["left","right"]} backgroundColor={colors.surface} padding={0}>
    <Header mode={m.mode} title="Tin nhắn" style={s.header} actions={
      <NotificationBell />} />
    <View style={s.bar}>
      <View style={s.search}>
        <Ionicons name="search" size={20} color={colors.textSecondary} />
        <TextInput value={m.query} onChangeText={m.search} autoCorrect={false} returnKeyType="search"
          accessibilityLabel="Tìm hội thoại" style={s.input} placeholderTextColor={colors.placeholder}
          placeholder={tutor ? "Tìm trong tin nhắn đã lưu" : "Tìm kiếm gia sư hoặc tin nhắn…"} />
        {!!m.query && <IconButton accessibilityLabel="Xóa từ khóa" onPress={() => m.search("")}
          icon={<Ionicons name="close-circle" size={20} color={colors.textSecondary} />} />}
      </View>
    </View>
    <FlatList data={m.items} keyExtractor={t=>t.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      contentContainerStyle={s.content} refreshing={m.loading === "refresh"} onRefresh={m.refresh}
      onEndReached={m.more} onEndReachedThreshold={0.3}
      renderItem={({item})=><ConversationRow item={item} open={()=>openChat({conversationId:item.id})} />}
      ListEmptyComponent={m.error ? undefined : m.loading ? <Loading label="Đang tải hội thoại…" /> :
        <EmptyState variant="fullscreen" icon={<Ionicons name="chatbubbles-outline" size={36} color={colors.primary} />}
          title={searching ? "Không tìm thấy cuộc trò chuyện phù hợp." : "Chưa có cuộc trò chuyện nào."}
          description={searching ? "Thử tên hoặc nội dung tin nhắn khác." : tutor ?
            "Tin nhắn của học viên sẽ xuất hiện ở đây." : "Chọn Nhắn tin trên hồ sơ gia sư để bắt đầu."} />}
      ListFooterComponent={m.error ? <ErrorState title="Không tải được tin nhắn" description={m.error} onRetry={m.refresh} /> :
        m.loading === "more" ? <ActivityIndicator color={colors.primary} /> : undefined} />
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  header:{paddingHorizontal:spacing.md,minHeight:64},
  bar:{paddingHorizontal:spacing.md,paddingVertical:spacing.smPlus,borderBottomWidth:1,borderColor:colors.border},
  search:{flexDirection:"row",alignItems:"center",gap:spacing.sm,paddingLeft:spacing.smPlus,
    backgroundColor:colors.background,borderRadius:radius.md,minHeight:46},
  input:{flex:1,color:colors.text,fontSize:typography.fontSize.sm,minHeight:44,paddingRight:spacing.sm},
  content:{flexGrow:1},
}));
