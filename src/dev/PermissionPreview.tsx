import { Card, PermissionState, useToast } from "@/shared/components";

const permissions = [
  ["location-outline", "Vị trí", "Quyền truy cập vị trí đang tắt."],
  ["camera-outline", "Máy ảnh", "Chưa có quyền sử dụng máy ảnh."],
  ["notifications-outline", "Thông báo", "Quyền gửi thông báo đang tắt."],
] as const;

export function PermissionPreview() {
  const { showToast } = useToast();
  const action = (label: string) => ({ label, onPress: () => showToast({ type: "info", title: label, message: "Chỉ thử giao diện" }) });
  return <>
    {permissions.map(([icon, title, description], i) => (
      <Card key={icon}>
        <PermissionState icon={icon} title={title} description={description}
          primaryAction={action(i ? "Mở cài đặt" : "Cấp quyền")}
          secondaryAction={action(i ? "Thử lại" : "Chọn phương án khác")} />
      </Card>
    ))}
  </>;
}
