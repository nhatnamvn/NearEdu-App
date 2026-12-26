import * as Picker from "expo-image-picker";
import { useRef, useState } from "react";
import { Image, Linking, Platform } from "react-native";

type PhotoSource = "camera" | "library";

export async function canReadPhotos(images: readonly { localUri: string }[]) {
  try {
    const sizes = await Promise.all(images.map(image => Image.getSize(image.localUri)));
    return sizes.every(size => size.width > 0 && size.height > 0);
  } catch { return false; }
}

export function usePhotoPicker() {
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function pick(source: PhotoSource, limit: number) {
    if (lock.current || limit < 1) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setBlocked(false);
    const camera = source === "camera";
    try {
      // Android system picker grants access only to the selected assets.
      const permission = camera ? await Picker.requestCameraPermissionsAsync() :
        Platform.OS === "ios" ? await Picker.requestMediaLibraryPermissionsAsync() : undefined;
      if (permission && !permission.granted) {
        setBlocked(!permission.canAskAgain);
        setError(camera ? "Cần quyền máy ảnh để chụp ảnh." : "Cần quyền thư viện để chọn ảnh.");
        return;
      }
      const result = camera ? await Picker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.65 }) :
        await Picker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: limit > 1, selectionLimit: limit, quality: 0.65 });
      if (result.canceled) return;
      if (!result.assets.length || result.assets.some(asset => !asset.uri || (asset.type && asset.type !== "image") ||
        (asset.mimeType && !asset.mimeType.startsWith("image/")) || asset.fileSize === 0)) {
        return setError("Tệp không phải ảnh hợp lệ.");
      }
      if (result.assets.some(asset => typeof asset.fileSize === "number" && asset.fileSize > 5 * 1024 * 1024)) {
        return setError("Ảnh vượt quá dung lượng tối đa 5MB. Vui lòng chọn ảnh nhẹ hơn.");
      }
      const added = result.assets.map(asset => ({ localUri: asset.uri, source }));
      if (added.length > limit) return setError("Bạn chỉ có thể thêm " + limit + " ảnh.");
      if (!await canReadPhotos(added)) return setError("Không đọc được ảnh. Vui lòng chọn lại.");
      return added;
    } catch {
      setError(camera ? "Không mở được máy ảnh. Hãy kiểm tra quyền hoặc chọn ảnh có sẵn." : "Không mở được thư viện. Vui lòng thử lại.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { pick, busy, error, blocked, setError,
    settings: () => void Linking.openSettings().catch(() => setError("Hãy mở Cài đặt và cấp quyền cho NearEdu.")),
  };
}
