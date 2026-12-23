import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export function useKeyboardHeight() {
  const [height,setHeight] = useState<number>();
  useEffect(()=>{
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow",e=>setHeight(e.endCoordinates.screenY));
    const hide = Keyboard.addListener("keyboardDidHide",()=>setHeight(undefined));
    return ()=>{show.remove();hide.remove();};
  },[]);
  return height;
}
