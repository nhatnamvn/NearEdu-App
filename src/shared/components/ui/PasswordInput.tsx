import { useColors } from "@/shared/theme/ThemeProvider";
import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { IconButton } from "./IconButton";
import { Button } from "./Button";
import { Input, type InputProps } from "./Input";

export type PasswordInputProps = Omit<InputProps, "secureTextEntry" | "endAdornment"> & { iconToggle?: boolean };

export function PasswordInput({ iconToggle, disabled, ...props }: PasswordInputProps) {
  const colors = useColors();
  const [visible, setVisible] = useState(false);
  return (
    <Input
      label="Mật khẩu"
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      disabled={disabled}
      secureTextEntry={!visible}
      endAdornment={iconToggle ? (
        <IconButton accessibilityLabel={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"} disabled={disabled}
          style={{ minHeight: 40, minWidth: 44 }} onPress={() => setVisible(!visible)}
          icon={<Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textSecondary} />} />
      ) : <Button
          title={visible ? "Ẩn" : "Hiện"}
          accessibilityLabel={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          variant="ghost"
          size="sm"
          disabled={disabled}
          onPress={() => setVisible(!visible)}
        />
      }
    />
  );
}
