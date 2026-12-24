import { useColors } from "@/shared/theme/ThemeProvider";
import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ActivityIndicator, StyleSheet } from "react-native";
import { spacing, typography } from "../../theme";
import { IconButton } from "./IconButton";
import { Input, type InputProps } from "./Input";

export interface SearchInputProps extends Omit<InputProps, "startAdornment" | "endAdornment"> {
  loading?: boolean;
  filterAction?: () => void;
  onClear?: () => void;
  clearLabel?: string;
}

export function SearchInput({
  value, defaultValue = "", onChangeText, onClear, clearLabel = "Xóa tìm kiếm",
  loading, filterAction, disabled, editable, readOnly, label, accessibilityLabel, ...props
}: SearchInputProps) {
  const colors = useColors();
  const [draft, setDraft] = useState(defaultValue);
  const query = value ?? draft;
  function changeQuery(text: string) {
    if (value === undefined) setDraft(text);
    onChangeText?.(text);
  }

  return (
    <Input
      returnKeyType="search"
      placeholder="Tìm kiếm"
      {...props}
      label={label}
      accessibilityLabel={accessibilityLabel ?? label ?? "Tìm kiếm"}
      value={query}
      onChangeText={changeQuery}
      disabled={disabled}
      editable={editable}
      readOnly={readOnly}
      startAdornment={<Ionicons name="search" size={spacing.mdPlus} style={styles.icon} color={colors.textSecondary} />}
      endAdornment={<>
        {loading && <ActivityIndicator accessibilityLabel="Đang tìm" color={colors.primary} />}
        {query.length > 0 && (
          <IconButton
            accessibilityLabel={clearLabel}
            disabled={disabled || editable === false || readOnly}
            icon={<Ionicons name="close-circle" color={colors.textSecondary} size={typography.fontSize.xl} />}
            onPress={() => { changeQuery(""); onClear?.(); }}
          />
        )}
        {filterAction && <IconButton accessibilityLabel="Bộ lọc" disabled={disabled} onPress={filterAction}
          icon={<Ionicons name="options-outline" size={spacing.mdPlus} color={disabled ? colors.textDisabled : colors.primary} />} />}
      </>}
    />
  );
}

const styles = StyleSheet.create({ icon: { marginLeft: spacing.smPlus } });
