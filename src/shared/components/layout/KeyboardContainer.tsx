import { KeyboardAvoidingView, Platform, StyleSheet, type KeyboardAvoidingViewProps } from "react-native";

export type KeyboardContainerProps = KeyboardAvoidingViewProps;

export function KeyboardContainer({ behavior, style, ...props }: KeyboardContainerProps) {
  return (
    <KeyboardAvoidingView
      behavior={behavior ?? Platform.select({ ios: "padding", android: "height" })}
      {...props}
      style={[styles.container, style]}
    />
  );
}

const styles = StyleSheet.create({ container: { flex: 1 } });
