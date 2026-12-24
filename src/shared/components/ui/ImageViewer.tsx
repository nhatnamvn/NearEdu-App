import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, FlatList, Image, Modal, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { spacing, typography } from "../../theme";
import { ModalToastHost } from "../common/Toast";
import { Button } from "./Button";
import { IconButton } from "./IconButton";

type Source = ImageSourcePropType | string;
export interface ImageViewerProps {
  visible: boolean;
  images: readonly Source[];
  initialIndex?: number;
  onClose: () => void;
}

function Photo({ source, width, height, label, zoom, toggle }: {
  source: Source; width: number; height: number; label: string; zoom: boolean; toggle: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const horizontal = useRef<ComponentRef<typeof ScrollView>>(null);
  const vertical = useRef<ComponentRef<typeof ScrollView>>(null);
  const scale = zoom ? 2 : 1;
  const image = (
    <Image key={attempt} source={typeof source === "string" ? { uri: source } : source}
      accessibilityLabel={label} resizeMode="contain" style={{ width: width * scale, height: height * scale }}
      onLoadStart={() => setStatus("loading")} onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />
  );
  return (
    <View style={{ width, height }}>
      <ScrollView ref={horizontal} horizontal nestedScrollEnabled scrollEnabled={zoom}
        onContentSizeChange={w => horizontal.current?.scrollTo({ x: Math.max(0, (w - width) / 2), animated: false })}>
        <ScrollView ref={vertical} nestedScrollEnabled scrollEnabled={zoom}
          onContentSizeChange={(_, h) => vertical.current?.scrollTo({ y: Math.max(0, (h - height) / 2), animated: false })}>
          {image}
        </ScrollView>
      </ScrollView>
      {status === "loading" && <ActivityIndicator accessibilityLabel="Đang tải ảnh" color={colors.white} style={styles.center} />}
      {status === "error" && <View style={styles.center}>
        <Text accessibilityRole="alert" style={styles.text}>Không thể tải ảnh</Text>
        <Button title="Thử lại" onPress={() => { setStatus("loading"); setAttempt(n => n + 1); }} />
      </View>}
      {status === "ready" && <IconButton style={styles.zoom} accessibilityLabel={zoom ? "Thu nhỏ" : "Phóng to"} onPress={toggle}
        icon={<Ionicons name={zoom ? "contract" : "expand"} color={colors.white} size={spacing.lg} />} />}
    </View>
  );
}

function Gallery({ images, initialIndex = 0, onClose }: Omit<ImageViewerProps, "visible">) {
  const styles = useStyles();
  const colors = useColors();
  const [page, setPage] = useState(initialIndex);
  const [zoom, setZoom] = useState(false);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const index = Math.max(0, Math.min(images.length - 1, Math.trunc(page)));
  return (
    <SafeAreaView style={styles.screen} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <View style={styles.header}>
        <Text style={styles.text} accessibilityLiveRegion="polite">{images.length ? index + 1 : 0}/{images.length}</Text>
        <IconButton accessibilityLabel="Đóng ảnh" onPress={onClose}
          icon={<Ionicons name="close" color={colors.white} size={spacing.xl} />} />
      </View>
      <View style={styles.screen} onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
        {!images.length ? <View style={styles.center}><Text style={styles.text}>Không có ảnh</Text></View>
          : width > 0 && height > 0 && <FlatList key={width} horizontal pagingEnabled data={images}
            showsHorizontalScrollIndicator={false} scrollEnabled={!zoom} initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            keyExtractor={(_, i) => String(i)}
            onMomentumScrollEnd={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item, index: i }) => (
              <Photo source={item} width={width} height={height} label={`Ảnh ${i + 1}`}
                zoom={zoom && i === index} toggle={() => { setPage(i); setZoom(v => !v); }} />
            )} />}
      </View>
    </SafeAreaView>
  );
}

export function ImageViewer({ visible, ...props }: ImageViewerProps) {
  const styles = useStyles();
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={props.onClose}>
      <SafeAreaProvider style={styles.screen}>
        {visible && <Gallery {...props} />}
        <ModalToastHost visible={visible} />
      </SafeAreaProvider>
    </Modal>
  );
}

const useStyles = makeStyles(colors => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.black },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md },
  text: { color: colors.white, fontSize: typography.fontSize.md },
  center: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", gap: spacing.md },
  zoom: { position: "absolute", bottom: spacing.md, right: spacing.md, backgroundColor: colors.secondaryAction },
}));
