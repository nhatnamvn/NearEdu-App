import { makeStyles } from "@/shared/theme/ThemeProvider";
import { avatarInitials } from "./avatarInitials";
import { useState } from "react";
import { Image, StyleSheet, Text, View, type ViewProps } from "react-native";
import { radius, spacing, typography } from "../../theme";

export interface AvatarProps extends ViewProps {
  name: string;
  uri?: string;
  size?: number;
  light?: boolean;
}

export function Avatar({ name, uri, size = spacing.xxl, light, style, accessibilityLabel, ...props }: AvatarProps) {
  const styles = useStyles();
  const [failedUri, setFailedUri] = useState<string>();
  const initials = avatarInitials(name);
  return (
    <View
      {...props}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? (name.trim() || "Ảnh đại diện")}
      style={[styles.avatar, light && styles.light, { width: size, height: size }, style]}
    >
      {uri && uri !== failedUri ? (
        <Image key={uri} accessible={false} source={{ uri }} style={styles.image} onError={() => setFailedUri(uri)} />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.initials, light && styles.blue, { fontSize: size * 0.4 }]}>{initials}</Text>
      )}
    </View>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  avatar: {
    backgroundColor: colors.secondaryAction, borderRadius: radius.full,
    alignItems: "center", justifyContent: "center", overflow: "hidden",
  },
  light: { backgroundColor: colors.skyWash, borderWidth: 1, borderColor: colors.border },
  blue: { color: colors.primary },
  image: { width: "100%", height: "100%" },
  initials: { color: colors.white, fontWeight: typography.fontWeight.semibold },
}));
