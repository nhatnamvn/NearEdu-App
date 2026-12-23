import { useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Modal, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  Button, Card, Checkbox, Column, Divider, EmptyState, ErrorState, Header, Loading,
  NoConnection, Row, ScreenContainer, SectionHeader, Skeleton, type StateViewVariant,
} from "@/shared/components";
import { ModalToastHost } from "@/shared/components/common/Toast";
import { spacing } from "@/shared/theme";

type PreviewKind = "empty" | "error" | "offline" | "loading";

interface StateExampleProps {
  kind: PreviewKind;
  variant: StateViewVariant;
  withAction: boolean;
  customEmpty: boolean;
  onShowLoading: () => void;
}

function StateExample({ kind, variant, withAction, customEmpty, onShowLoading }: StateExampleProps) {
  const colors = useColors();
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    if (!retrying) return;
    const timer = setTimeout(() => setRetrying(false), 1800);
    return () => clearTimeout(timer);
  }, [retrying]);

  const onRetry = withAction ? () => setRetrying(true) : undefined;
  switch (kind) {
    case "loading":
      return (
        <Column gap={spacing.sm}>
          <Loading /><Skeleton /><Skeleton width="65%" />
        </Column>
      );
    case "error":
      return <ErrorState variant={variant} loading={retrying} onRetry={onRetry} />;
    case "offline":
      return <NoConnection variant={variant} loading={retrying} onRetry={onRetry} />;
    case "empty":
      return (
        <EmptyState
          variant={variant}
          title={customEmpty ? "Mẫu mô tả dài" : "Thư mục còn trống"}
          description={customEmpty
            ? "Phần mô tả này trải dài trên nhiều dòng để kiểm tra khoảng cách giữa biểu tượng, tiêu đề và nút hành động khi phóng to chữ."
            : "Tài liệu bạn thêm vào thư mục sẽ xuất hiện ở đây."}
          icon={customEmpty ? (
            <Ionicons name="book-outline"
              size={variant === "compact" ? spacing.lg : spacing.xl} color={colors.primary} />
          ) : undefined}
          action={withAction && <Button title="Xem trạng thái tải" size="sm" variant="outline" onPress={onShowLoading} />}
        />
      );
  }
}

export function StatesPreview() {
  const [kind, setKind] = useState<PreviewKind>("empty");
  const [compact, setCompact] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [withAction, setWithAction] = useState(true);
  const [customEmpty, setCustomEmpty] = useState(false);
  const example = (
    <StateExample
      key={kind}
      kind={kind}
      variant={fullscreen ? "fullscreen" : compact ? "compact" : "default"}
      withAction={withAction}
      customEmpty={customEmpty}
      onShowLoading={() => { setFullscreen(false); setKind("loading"); }}
    />
  );

  return (
    <Card>
      <SectionHeader title="Trạng thái dữ liệu" />
      <Row gap={spacing.sm} style={styles.wrap}>
        {([
          ["empty", "Trống"], ["error", "Lỗi"], ["offline", "Mất mạng"], ["loading", "Đang tải"],
        ] as const).map(([value, label]) => (
          <Button
            key={value} title={label} size="sm" variant={kind === value ? "primary" : "outline"}
            accessibilityState={{ selected: kind === value }} onPress={() => setKind(value)}
          />
        ))}
      </Row>
      <Divider />
      {fullscreen ? (
        <Modal visible animationType="fade" onRequestClose={() => setFullscreen(false)}>
          <SafeAreaProvider>
            <ScreenContainer scroll>
              <Header title="Xem toàn màn hình" onBack={() => setFullscreen(false)} backLabel="Đóng bản xem trước" />
              {example}
            </ScreenContainer>
            <ModalToastHost visible={fullscreen} />
          </SafeAreaProvider>
        </Modal>
      ) : example}
      {kind !== "loading" && (
        <Column>
          <Divider />
          <Row gap={spacing.md} style={styles.wrap}>
            <Checkbox label="Hiện nút hành động" checked={withAction} onValueChange={setWithAction} />
            <Checkbox label="Bố cục gọn" checked={compact} onValueChange={setCompact} />
          </Row>
          {kind === "empty" && (
            <Checkbox label="Thử biểu tượng sách và mô tả dài" checked={customEmpty} onValueChange={setCustomEmpty} />
          )}
          <Button size="sm" variant="ghost" title="Xem toàn màn hình" onPress={() => setFullscreen(true)} />
        </Column>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({ wrap: { flexWrap: "wrap" } });
