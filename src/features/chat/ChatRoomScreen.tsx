import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import { useKeyboardHeight } from "./useKeyboardHeight";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet,
  Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState, ErrorState, IconButton, Loading } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { Message } from "@/types/domain";
import { clock, dateKey, dayLabel, type Entry } from "./chat";
import { ConversationRow } from "./ConversationRow";
import { RoomHeader } from "./RoomHeader";
import { useChatRoom } from "./useChatRoom";

function Bubble({line,mine,day}:{line:Message;mine:boolean;day:boolean}) {
  const s = useStyles();
  return <View>
    {day && <Text style={s.day}>{dayLabel(line.sentAt)}</Text>}
    <View style={[s.bubble,mine ? s.out : s.incoming]}>
      <Text selectable style={[s.text,mine && s.white]}>{line.text}</Text>
      <Text style={[s.time,mine && s.white]}>{clock(line.sentAt)}{mine && line.status === "sent" ? " ✓" : ""}</Text>
    </View>
  </View>;
}

export default function ChatRoomScreen({entry}:{entry:Entry}) {
  const s = useStyles();
  const colors = useColors();
  const m = useChatRoom(entry);
  const { room,mode } = m;
  const list = useRef<FlatList<Message>>(null);
  const [away,setAway] = useState(false);
  const height = useKeyboardHeight();
  const back = () => router.canGoBack() ? router.back() : router.replace(mode === "learner" ? "/learner/messages" : "/tutor/messages");
  const bottom = () => list.current?.scrollToOffset({offset:0,animated:true});
  // Inverted history appends at the far edge, so an older page preserves the native offset.
  useEffect(()=>{
    if (!m.sent) return;
    const frame = requestAnimationFrame(()=>list.current?.scrollToOffset({offset:0,animated:false}));
    return ()=>cancelAnimationFrame(frame);
  },[m.sent]);
  const owner = room?.context.participants[mode === "learner" ? 0 : 1].userId;
  const issue = m.error || m.warning;
  return <KeyboardAvoidingView style={[s.root,{maxHeight:height}]} behavior={Platform.OS==="ios" ? "padding" : undefined}>
    <RoomHeader data={room?.context} back={back} />
    <SafeAreaView style={s.fill} edges={height ? ["left","right"] : ["left","right","bottom"]}>
      {m.choices ? <FlatList data={m.choices} keyExtractor={t=>t.id}
        ListHeaderComponent={<Text style={s.choose}>Chọn cuộc trò chuyện để tiếp tục</Text>}
        renderItem={({item})=><ConversationRow item={item} open={()=>m.choose(item.id)} />} /> :
        !room ? m.loading ? <Loading label="Đang tải tin nhắn…" /> :
          <ErrorState title="Không thể mở cuộc trò chuyện" description={m.error} onRetry={m.refresh} /> : <>
        <View style={s.timeline}>
          <FlatList inverted ref={list} data={room.items} keyExtractor={line=>line.id} keyboardShouldPersistTaps="handled"
            style={s.fill} contentContainerStyle={s.list}
            onScroll={e=>setAway(e.nativeEvent.contentOffset.y>220)} scrollEventThrottle={100}
            onEndReached={m.more} onEndReachedThreshold={0.35}
            ListFooterComponent={m.older ? <ActivityIndicator color={colors.primary} /> : undefined}
            renderItem={({item,index})=>{
              const older = room.items[index+1];
              return <Bubble line={item} mine={owner===item.senderId} day={!older || dateKey(older.sentAt)!==dateKey(item.sentAt)} />;
            }} />
          {!room.items.length && <View style={s.empty} pointerEvents="none">
            <EmptyState title="Chưa có tin nhắn nào." description="Gửi lời chào để bắt đầu trò chuyện."
              icon={<Ionicons name="chatbubble-ellipses-outline" size={32} color={colors.primary} />} />
          </View>}
          {away && <IconButton accessibilityLabel="Xuống cuối" style={s.bottom} onPress={bottom}
            icon={<Ionicons name="arrow-down" size={22} color={colors.primary} />} />}
        </View>
        {!!issue && <Pressable accessibilityRole="button" onPress={m.refresh}><Text style={s.error}>{issue} Thử lại</Text></Pressable>}
        {!!m.sendError && <Text accessibilityRole="alert" style={s.error}>{m.sendError}</Text>}
        <View style={s.composer}>
          <TextInput multiline value={m.draft} onChangeText={m.change} style={s.input}
            placeholder="Nhập tin nhắn" accessibilityLabel="Nhập tin nhắn" placeholderTextColor={colors.placeholder} />
          <Pressable accessibilityRole="button" accessibilityLabel="Gửi tin nhắn" onPress={m.send}
            disabled={!m.draft.trim() || m.sending || m.loading}
            style={[s.send,(!m.draft.trim() || m.loading) && s.disabled]}>
            {m.sending ? <ActivityIndicator color={colors.white} /> : <Ionicons name="send" size={20} color={colors.white} />}
          </Pressable>
        </View>
      </>}
    </SafeAreaView>
  </KeyboardAvoidingView>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  root:{flex:1,backgroundColor:colors.surface},fill:{flex:1},
  timeline:{flex:1,backgroundColor:colors.background,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.border},
  list:{paddingHorizontal:spacing.md,paddingVertical:spacing.sm},
  choose:{color:colors.navy,fontSize:typography.fontSize.md,fontWeight:"600",padding:spacing.md},
  empty:{...StyleSheet.absoluteFill,justifyContent:"center"},
  bottom:{position:"absolute",right:spacing.md,bottom:spacing.sm,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},
  day:{alignSelf:"center",backgroundColor:colors.border,color:colors.textSecondary,borderRadius:radius.full,
    fontSize:12,paddingVertical:4,paddingHorizontal:spacing.smPlus,marginVertical:spacing.sm},
  bubble:{maxWidth:"80%",paddingHorizontal:spacing.smPlus,paddingVertical:spacing.sm,borderRadius:radius.lg,marginVertical:6,gap:4},
  out:{alignSelf:"flex-end",backgroundColor:colors.primaryAction,borderBottomRightRadius:4},
  incoming:{alignSelf:"flex-start",backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderBottomLeftRadius:4},
  text:{color:colors.text,fontSize:15,lineHeight:22},white:{color:colors.white},
  time:{fontSize:11,color:colors.textSecondary,alignSelf:"flex-end"},
  composer:{flexDirection:"row",alignItems:"flex-end",padding:spacing.smPlus,gap:spacing.sm,
    borderTopWidth:1,borderColor:colors.border,backgroundColor:colors.surface},
  input:{flex:1,minHeight:44,maxHeight:120,fontSize:15,lineHeight:21,paddingHorizontal:spacing.md,paddingVertical:10,
    borderRadius:22,color:colors.text,backgroundColor:colors.background,borderWidth:1,borderColor:colors.border},
  send:{alignItems:"center",justifyContent:"center",width:44,height:44,borderRadius:radius.full,backgroundColor:colors.primaryAction},
  disabled:{opacity:0.48},error:{fontSize:13,textAlign:"center",color:colors.errorDark,padding:spacing.sm},
}));
