import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback,useRef,useState } from "react";
import { ActivityIndicator,Alert,AppState,Linking,Pressable,Text,View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { requestId } from "@/features/auth/utils/validation";
import { Switch } from "@/shared/components";
import { spacing,typography } from "@/shared/theme";
import { onSync,permission,syncDevice } from "./device";
import { perform,type State,type Task } from "./settingsAction";

export function ReminderSwitch(){
  const colors = useColors();
  const api=useServices();
  const [state,set]=useState<State>({});
  const [busy,spin]=useState(false);
  const gate=useRef({version:0,locked:false,state:{} as State}).current;
  const run=useCallback(async(task:Task)=>{
    if(gate.locked) return;
    const version=gate.version;
    const current=()=>version===gate.version;
    gate.locked=true;
    spin(true);
    try {
      const next=await perform(task,gate.state,{settings:api.settings,permission,current,
        id:requestId,sync:()=>syncDevice(api,current)});
      if(current()) {
        gate.state=next;
        set(next);
      }
    } finally {
      if(current()){ gate.locked=false;spin(false); }
    }
  },[api,gate]);

  useFocusEffect(useCallback(()=>{
    void run({kind:"load"});
    const stop=onSync((owner,result)=>{
      if(gate.locked || gate.state.prefs?.userId!==owner ||
        gate.state.retry?.kind==="save" || gate.state.retry?.kind==="load") return;
      const retry=result==="synced"?undefined:result==="permission"?"permission":"sync";
      gate.state={...gate.state,retry:retry?{kind:retry}:undefined};
      set(gate.state);
    });
    const sub=AppState.addEventListener("change",s=>{
      if(s!=="active") return;
      const {retry,access}=gate.state;
      if(retry?.kind!=="save") void run({kind:"load"});
      else if(access==="blocked") void run(retry);
    });
    return ()=>{ ++gate.version;gate.locked=false;stop();sub.remove(); };
  },[gate,run]));

  const {prefs,access,retry}=state;
  const enabled=!!prefs?.reminders.remindersEnabled;
  const checkAccess=retry?.kind!=="load" && !(retry?.kind==="save" && !retry.value);
  const blocked=checkAccess && access==="blocked";
  const unavailable=checkAccess && access==="unavailable";
  const needsPermission=retry?.kind==="permission" || retry?.kind==="save" && retry.value && access!=="granted";
  const disabled=busy || !prefs || (!enabled && (blocked || unavailable));
  const open=()=>void Linking.openSettings().catch(()=>Alert.alert("Hãy mở cài đặt thông báo của thiết bị."));
  function change(value:boolean){
    const version=gate.version;
    const save=()=>{if(version===gate.version) void run({kind:"save",value});};
    if(!value || access==="granted") return save();
    Alert.alert("Nhận lời nhắc?","NearEdu cần quyền thông báo để nhắc Check-in và Check-out, kể cả khi bạn đóng ứng dụng.",[
      {text:"Để sau",style:"cancel"},{text:"Tiếp tục",onPress:save}]);
  }
  const help=unavailable?"Thiết bị chưa hỗ trợ nhắc lịch." :
    retry?.kind==="load"?"Chưa tải được cài đặt." :
    blocked?"Thông báo đang bị chặn trên thiết bị." :
    access==="error" && needsPermission?"Chưa kiểm tra được quyền thông báo. Hãy thử lại." :
    needsPermission?"Chưa cấp được quyền thông báo." :
    retry?.kind==="save"?"Chưa lưu được tùy chọn." :
    retry?.kind==="sync"?"Chưa đồng bộ được lịch trên máy." :
    access==="denied"?"Máy chưa cho phép nhắc lịch.":"";
  const label=blocked?"Mở cài đặt":needsPermission?"Cấp quyền":retry?.kind==="save"?"Thử lưu lại":
    retry?.kind==="sync"?"Đồng bộ lại":retry?.kind==="load"?"Tải lại":"Cấp quyền";
  return <View style={{paddingHorizontal:spacing.smPlus}}>
    <View style={{flexDirection:"row",alignItems:"center",gap:spacing.sm,minHeight:52}}>
      <Ionicons name={enabled?"notifications":"notifications-outline"} size={20}
        color={disabled?colors.textDisabled:enabled?colors.primary:colors.navy}/>
      <Text style={{flex:1,fontSize:typography.fontSize.sm,fontWeight:"500",color:colors.text}}>Thông báo nhắc lịch</Text>
      <View style={{width:56,alignItems:"center",justifyContent:"center"}}>
        <Switch accessibilityLabel="Thông báo nhắc lịch" accessibilityState={{checked:enabled,disabled,busy}}
          hitSlop={8} disabled={disabled} value={enabled} onValueChange={change}/>
        {busy && <ActivityIndicator style={{position:"absolute"}} color={colors.navy}/>}
      </View>
    </View>
    {!!help && <Text accessibilityLiveRegion="polite" style={{color:colors.warningDark}}>{help}</Text>}
    {!!help && !unavailable && <Pressable accessibilityRole="button" disabled={busy}
      style={{minHeight:44,justifyContent:"center"}}
      onPress={()=>blocked?open():retry?void run(retry):change(true)}>
      <Text style={{color:colors.primary,fontWeight:"600"}}>{label}</Text>
    </Pressable>}
  </View>;
}
