import { useColors } from "@/shared/theme/ThemeProvider";
import { useCallback,useRef,useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router,useFocusEffect } from "expo-router";
import { AppState,View } from "react-native";
import { IconButton } from "@/shared/components";
import { useServices } from "@/features/auth/providers/AuthProvider";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import { subscribe } from "./events";

export function NotificationBell(){
  const colors = useColors();
  const {mode}=useActiveMode();
  const {notification}=useServices();
  const [count,set]=useState(0);
  const opening=useRef(false);
  useFocusEffect(useCallback(()=>{
    opening.current=false;
    let seq=0;
    function refresh(){
      const id=++seq;
      void notification.getUnreadCount(mode).then(r=>{if(id===seq && r.ok)set(r.data);}).catch(()=>{});
    }
    refresh();
    const unsub=subscribe(refresh);
    const sub=AppState.addEventListener("change",s=>{if(s==="active") refresh();});
    return ()=>{++seq;unsub();sub.remove();};
  },[mode,notification]));
  return <IconButton accessibilityLabel={"Thông báo, "+count+" chưa đọc"}
    onPress={()=>{if(!opening.current){opening.current=true;router.push("/notifications");}}}
    icon={<View><Ionicons name="notifications-outline" size={23} color={mode==="tutor"?colors.white:colors.text}/>
      {count>0 && <View style={{position:"absolute",top:0,right:0,width:9,height:9,borderRadius:5,backgroundColor:colors.error}}/>}
    </View>}/>;
}
