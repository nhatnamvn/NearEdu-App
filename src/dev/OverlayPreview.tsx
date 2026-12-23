import { makeStyles } from "@/shared/theme/ThemeProvider";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import {
  BottomSheet, Button, Card, ImageViewer, Input, Modal, Row, SectionHeader, useToast, type ToastOptions,
} from "@/shared/components";
import { spacing, typography } from "@/shared/theme";

const messages = [
  ["success", "Thành công"], ["error", "Lỗi"], ["warning", "Cảnh báo"], ["info", "Thông tin"],
] as const;

const samples = [
  require("@/assets/images/android-icon-background.png"),
  require("@/assets/images/logo-glow.png"),
  require("@/assets/expo.icon/Assets/grid.png"),
];

export function OverlayPreview() {
  const styles = useStyles();
  const { showToast } = useToast();
  const [panel, setPanel] = useState<"short" | "long" | "input" | "modal" | null>(null);
  const [gallery, setGallery] = useState<"one" | "many" | "error" | null>(null);
  const close = () => setPanel(null);
  const notify = (type: ToastOptions["type"], title: string) => showToast({
    type, title, message: "Thông báo thử nghiệm",
    position: type === "warning" ? "bottom" : "top",
    action: type === "info" ? { label: "Đã hiểu", onPress: () => showToast({ type: "success", title: "Đã nhận" }) } : undefined,
  });

  return <>
    <Card>
      <SectionHeader title="Toast" />
      <Row gap={spacing.sm} style={styles.wrap}>
        {messages.map(([type, title]) =>
          <Button key={type} size="sm" variant="outline" title={title} onPress={() => notify(type, title)} />)}
      </Row>
      <Button title="Xếp hàng 3 thông báo" onPress={() => {
        [1, 2, 3].forEach(n => showToast({ type: "info", title: `Thông báo ${n}/3`, duration: 1800 }));
      }} />
      <Button variant="outline" title="Thử trong Modal" onPress={() => setPanel("modal")} />
    </Card>
    <Card>
      <SectionHeader title="Bottom Sheet" />
      <Row gap={spacing.sm} style={styles.wrap}>
        <Button title="Ngắn" onPress={() => setPanel("short")} />
        <Button title="Dài" onPress={() => setPanel("long")} />
        <Button title="Bàn phím và footer" variant="outline" onPress={() => setPanel("input")} />
      </Row>
    </Card>
    <Card>
      <SectionHeader title="Image Viewer" />
      <Row gap={spacing.sm} style={styles.wrap}>
        <Button title="Một ảnh" onPress={() => setGallery("one")} />
        <Button title="Nhiều ảnh" onPress={() => setGallery("many")} />
        <Button title="Lỗi tải ảnh" variant="outline" onPress={() => setGallery("error")} />
      </Row>
    </Card>
    <Modal title="Kiểm tra lớp hiển thị" visible={panel === "modal"} onClose={close}>
      <Button title="Hiện thông báo" onPress={() => notify("info", "Toast trong Modal")} />
    </Modal>
    <BottomSheet visible={panel !== null && panel !== "modal"} title="Bảng tùy chọn" onClose={close}
      description="Thử chạm bên ngoài hoặc dùng nút quay lại."
      footer={<Button title="Hoàn tất" onPress={close} />}>
      {panel === "input" && <Input label="Văn bản" placeholder="Nhập để mở bàn phím" />}
      {panel === "long" && Array.from({ length: 30 }, (_, i) =>
        <Text style={styles.text} key={i}>Dòng kiểm tra cuộn {i + 1}</Text>)}
      <Button title="Hiện Toast" variant="outline" onPress={() => notify("success", "Toast trong bảng")} />
    </BottomSheet>
    <ImageViewer visible={gallery !== null} onClose={() => setGallery(null)}
      initialIndex={gallery === "many" ? 1 : 0}
      images={gallery === "many" ? samples : gallery === "one" ? [samples[2]] : ["data:image/png;base64,AAAA"]} />
  </>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  wrap: { flexWrap: "wrap" },
  text: { fontSize: typography.fontSize.md, color: colors.text },
}));
