import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { ActivityIndicator,FlatList,Pressable,StyleSheet,Text,View } from "react-native";
import { Header,ScreenContainer,EmptyState,ErrorState,Loading } from "@/shared/components";
import { typography } from "@/shared/theme";
import type { AppNotification,NotificationType } from "@/types/domain";
import { useInbox } from "./useInbox";
import { stamp,outcome } from "./presentation";

const icons:Record<NotificationType,keyof typeof Ionicons.glyphMap>={
  booking:"calendar-outline",session:"time-outline",cancellation:"alert-circle-outline",appeal:"document-text-outline",
  review:"star",verification:"shield-checkmark-outline",conversation:"chatbubble-ellipses-outline",
};

const events = {accepted:"checkmark-circle-outline",rejected:"close-circle-outline",
  cancelled:"calendar-clear-outline",absence:"alert-circle-outline"} as const;

function Item({row,act,busy,loading}:{loading:boolean;row:AppNotification;act:ReturnType<typeof useInbox>["act"];busy:string}){
  const s = useStyles();
  const colors = useColors();
  const unread=row.readStatus==="unread",c=row.cancellation;
  const disabled=loading || !!busy;
  const tint=c||row.event==="rejected"||row.event==="absence"?colors.error:row.kind==="review"?colors.warningDark:colors.primary;
  return <View style={[s.row,unread&&s.unread,loading&&s.dim]}>
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={()=>void act(row)} style={s.line}>
      <View style={[s.icon,{backgroundColor:c?colors.errorLight:row.kind==="review"?colors.warningLight:colors.primaryLight}]}>
        <Ionicons name={row.event?events[row.event]:icons[row.kind]??"notifications-outline"} size={21} color={tint}/>
      </View>
      <View style={{flex:1,gap:4}}>
        <View style={s.heading}>
          <Text style={[s.title,unread&&s.bold]}>{row.title||"Thông báo"}</Text>
          <Text style={s.time}>{stamp(row.createdAt)}</Text>
          {unread&&<View accessibilityLabel="Chưa đọc" style={s.dot}/>}
        </View>
        {!!row.summary&&<Text style={s.body}>{row.summary}{row.startsAt?" · "+stamp(row.startsAt,Date.now(),true):""}</Text>}
        {c?.reason?<Text style={s.body}>Lý do hủy: {c.reason}</Text>:!!row.body&&<Text style={s.body}>{row.body}</Text>}
        {!!c?.response&&<Text style={[s.result,{color:c.response==="forgiven"?colors.successDark:colors.error}]}>{outcome(c.response)}</Text>}
      </View>
    </Pressable>
    {c?.canRespond&&!c.response&&<>
      <Text style={s.body}>Bên hủy bị trừ 0.5 điểm uy tín nếu bạn đồng ý thông cảm, hoặc 1 điểm nếu bạn không chấp nhận. Bạn không thể đổi phản hồi.</Text>
      <View style={s.actions}>
      <Pressable accessibilityRole="button" style={s.button} disabled={disabled} accessibilityState={{disabled}} onPress={()=>void act(row,"not_forgiven")}>
        <Text style={s.label}>Không chấp nhận</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={[s.button,s.primary]} disabled={disabled} accessibilityState={{disabled}} onPress={()=>void act(row,"forgiven")}>
        <Text style={[s.label,s.white]}>Đồng ý thông cảm</Text>
      </Pressable>
      </View>
    </>}
    {busy===row.id&&<ActivityIndicator color={colors.primary}/>}
  </View>;
}

export default function NotificationCenter(){
  const s = useStyles();
  const colors = useColors();
  const m=useInbox();
  const disabled=!m.count||!!m.busy||m.loading;
  return <ScreenContainer edges={["left","right","bottom"]} backgroundColor={colors.surface} padding={0}>
    <Header title="Thông báo" style={{paddingHorizontal:10}} mode={m.mode}
      onBack={()=>router.canGoBack()?router.back():router.replace(m.mode==="learner"?"/learner":"/tutor")}
      actions={<Pressable accessibilityRole="button" disabled={disabled} onPress={()=>void m.act()} style={s.read}>
        {m.busy==="all"?<ActivityIndicator color={m.mode==="tutor"?colors.onAction:colors.primary}/>:<Text style={[s.link,m.mode==="tutor"&&s.white,disabled&&s.dim]}>Đọc tất cả</Text>}
      </Pressable>}/>
    {m.loading && !!m.items.length && <Text accessibilityLiveRegion="polite" style={s.center}>Đang cập nhật thông báo…</Text>}
    <FlatList data={m.items} keyExtractor={n=>n.id} refreshing={m.loading&&!!m.items.length}
      onRefresh={()=>{if(!m.busy)void m.load();}}
      renderItem={({item})=><Item row={item} act={m.act} busy={m.busy} loading={m.loading}/>}
      ListEmptyComponent={m.loading?<Loading label="Đang tải thông báo…"/>:m.error?undefined:
        <EmptyState variant="fullscreen" icon={<Ionicons name="notifications-outline" size={36} color={colors.primary}/>}
          title="Bạn chưa có thông báo nào." description={m.mode==="tutor"?
            "Yêu cầu dạy, đánh giá và tin nhắn mới sẽ xuất hiện ở đây.":"Cập nhật lịch học và tin nhắn mới sẽ xuất hiện ở đây."}/>}
      ListFooterComponent={m.error?<ErrorState title="Chưa thể cập nhật" description={m.error}
        variant={m.items.length?"compact":"fullscreen"} onRetry={()=>void m.load(m.more)}/>:m.more?<Pressable accessibilityRole="button" disabled={m.loading||!!m.busy}
        style={s.center} onPress={()=>void m.load(true)}>
        <Text style={s.link}>Tải thêm</Text>
      </Pressable>:undefined}/>
  </ScreenContainer>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  row:{paddingHorizontal:16,paddingVertical:17,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.border,gap:12},
  unread:{backgroundColor:colors.primaryLight},line:{flexDirection:"row",gap:12},
  icon:{width:38,height:38,borderRadius:19,alignItems:"center",justifyContent:"center"},
  heading:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",gap:6},
  title:{flexGrow:1,flexShrink:1,fontSize:16,lineHeight:22,color:colors.text,fontWeight:"500",fontFamily:typography.fontFamily.heading},
  bold:{fontWeight:"700"},time:{color:colors.textSecondary,fontSize:12},
  dot:{width:7,height:7,borderRadius:4,backgroundColor:colors.primaryAction},
  body:{fontSize:14,lineHeight:20,color:colors.textSecondary},result:{fontSize:14,lineHeight:20,fontWeight:"600"},
  actions:{flexDirection:"row",flexWrap:"wrap",gap:8},
  button:{flexGrow:1,flexBasis:150,minHeight:44,justifyContent:"center",borderRadius:12,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,padding:8},
  primary:{backgroundColor:colors.primaryAction,borderColor:colors.primary},
  label:{fontSize:14,fontWeight:"600",textAlign:"center",color:colors.text},
  read:{minHeight:44,justifyContent:"center",paddingHorizontal:5},link:{fontSize:14,fontWeight:"600",color:colors.primary},
  dim:{opacity:0.5},white:{color:colors.white},center:{padding:24,alignItems:"center",textAlign:"center",gap:10,color:colors.textSecondary},
}));
