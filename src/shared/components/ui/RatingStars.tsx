import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../theme";

export interface RatingStarsProps {
  value: number;
  onChange?: (value: number) => void;
  maxRating?: number;
  size?: number;
  disabled?: boolean;
  readonly?: boolean;
  showValue?: boolean;
  reviewCount?: number;
}

export function RatingStars({
  value, onChange, maxRating = 5, size = spacing.mdPlus, disabled = false,
  readonly = !onChange, showValue, reviewCount,
}: RatingStarsProps) {
  const styles = useStyles();
  const colors = useColors();
  const interactive = !readonly && !!onChange;
  const count = Math.max(1, Math.floor(interactive ? Math.min(5, maxRating) : maxRating));
  const visualValue = Math.round(value * 2) / 2;
  const label = `${value} trên ${count} sao` + (reviewCount != null ? `, ${reviewCount} đánh giá` : "");
  return (
    <View style={[styles.row, disabled && styles.dim]} accessible={!interactive}
      accessibilityRole={interactive ? "radiogroup" : "text"} accessibilityLabel={label}>
      {Array.from({ length: count }, (_, i) => {
        const star = <Ionicons size={size} color={colors.warning}
          name={visualValue >= i + 1 ? "star" : visualValue > i ? "star-half" : "star-outline"} />;
        return interactive ? (
          <Pressable key={i} style={styles.target} accessibilityRole="radio" accessibilityLabel={`${i + 1} sao`}
            accessibilityState={{ checked: value === i + 1, disabled }} disabled={disabled} onPress={() => onChange(i + 1)}>
            {star}
          </Pressable>
        ) : <View key={i}>{star}</View>;
      })}
      {showValue && <Text style={styles.value}>{value}</Text>}
      {reviewCount != null && <Text style={styles.detail}>({reviewCount})</Text>}
    </View>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  target: { minWidth: spacing.xxl, minHeight: spacing.xxl, justifyContent: "center", alignItems: "center" },
  value: { color: colors.text, marginLeft: spacing.sm, fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold },
  detail: { color: colors.textSecondary, marginLeft: spacing.xs, fontSize: typography.fontSize.sm },
  dim: { opacity: 0.45 },
}));
