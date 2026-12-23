import { useState } from "react";
import { Card, RatingStars, SearchInput, SectionHeader, SegmentedControl, SettingRow, Switch, useToast } from "@/shared/components";
import { spacing } from "@/shared/theme";

export function ControlsPreview() {
  const { showToast } = useToast();
  const [pair, setPair] = useState(1);
  const [group, setGroup] = useState(1);
  const [enabled, setEnabled] = useState(false);
  const [rating, setRating] = useState(0);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const feedback = (title: string) => showToast({ type: "info", title });
  return <>
    <Card>
      <SectionHeader title="Nhóm lựa chọn" />
      <SegmentedControl value={pair} onChange={setPair}
        options={[{ label: "Danh sách", value: 1 }, { label: "Lưới", value: 2 }]} />
      <SegmentedControl variant="underline" value={group} onChange={setGroup}
        options={[{ label: "Tất cả", value: 1 }, { label: "Chờ duyệt", value: 2, badgeCount: 3 },
          { label: "Lịch sử", value: 3, disabled: true }]} />
    </Card>
    <Card>
      <SectionHeader title="Dòng cài đặt" />
      <SettingRow icon="settings-outline" title="Tùy chỉnh" divider onPress={() => feedback("Đã nhấn dòng điều hướng")} />
      <SettingRow icon="notifications-outline" title="Thông báo" description={enabled ? "Đã bật" : "Đã tắt"}
        onPress={() => setEnabled(!enabled)}
        rightElement={<Switch accessibilityLabel="Thông báo" value={enabled} onValueChange={setEnabled} />} />
      <SettingRow icon="language-outline" title="Ngôn ngữ" value="Tiếng Việt" />
      <SettingRow icon="lock-closed-outline" title="Đang khóa" disabled onPress={() => feedback("Đã nhấn")} />
      <SettingRow icon="log-out-outline" title="Đăng xuất" destructive onPress={() => feedback("Thử nút cảnh báo")} />
    </Card>
    <Card>
      <SectionHeader title="Đánh giá" />
      {[0, 3, 4.5, 4.9, 5].map(n => <RatingStars key={n} value={n} readonly showValue reviewCount={n === 4.9 ? 10 : undefined} />)}
      <SectionHeader title={`Chọn số sao · ${rating}/5`} />
      <RatingStars size={spacing.xl} value={rating} onChange={setRating} />
    </Card>
    <Card>
      <SectionHeader title="Tìm kiếm" />
      <SearchInput value={query} onChangeText={setQuery} loading={loading} filterAction={() => feedback("Mở bộ lọc")}
        onClear={() => feedback("Đã xóa")} onSubmitEditing={() => feedback("Đã nhận từ khóa")} />
      <SettingRow icon="time-outline" title="Đang tải"
        rightElement={<Switch accessibilityLabel="Đang tải" value={loading} onValueChange={setLoading} />} />
      <SearchInput disabled placeholder="Đã khóa" filterAction={() => feedback("Bộ lọc")} />
    </Card>
  </>;
}
