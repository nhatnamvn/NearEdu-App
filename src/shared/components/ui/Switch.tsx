import { useColors } from "@/shared/theme/ThemeProvider";
import { Switch as NativeSwitch, type SwitchProps as NativeSwitchProps } from "react-native";

export interface SwitchProps extends NativeSwitchProps {
  accessibilityLabel: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}

export function Switch(props: SwitchProps) {
  const colors = useColors();
  const off = props.disabled ? colors.switchDisabled : props.trackColor?.false ?? colors.switchOff;
  const on = props.disabled ? colors.switchDisabled : props.trackColor?.true ?? colors.primaryAction;
  return (
    <NativeSwitch
      thumbColor={colors.white}
      ios_backgroundColor={off}
      {...props}
      trackColor={{ false: off, true: on }}
    />
  );
}
