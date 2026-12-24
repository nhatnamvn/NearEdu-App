import { useState } from "react";
import { BottomSheet, Button, Loading, PermissionState, RadioButton } from "@/shared/components";
import type { TutorSortOption } from "@/types/domain";
import { sorts, type Discovery } from "../hooks/useDiscovery";
import { formatRadius } from "../utils/format";

export type Menu = "sort" | "radius" | "filter" | "need";

export function DiscoverySheets({ model: m, menu, close }: {
  model: Discovery; menu?: Menu; close: () => void;
}) {
  const loc = m.location;
  const [choosing, setChoosing] = useState(false);
  const demo = __DEV__ && choosing && !!loc.areas?.length;
  function dismiss() {
    setChoosing(false);
    loc.cancelGps();
  }
  const status = loc.permission;
  const blocked = status === "blocked";
  const denied = blocked || status === "denied";
  const manual = () => { m.select([]); m.setViewMode("map"); loc.startPin(); };
  return <>
    <BottomSheet title={menu === "sort" ? "Sắp xếp gia sư" : "Bán kính tìm kiếm"} visible={!loc.visible && (menu === "sort" || menu === "radius")} onClose={close}>
      {menu === "sort" ? (Object.keys(sorts) as TutorSortOption[]).map(key =>
        <RadioButton key={key} label={sorts[key]} selected={m.sort === key} onPress={() => { m.setSort(key); close(); }} />
      ) : ([2000,5000,10000] as const).map(value =>
        <RadioButton key={value} label={formatRadius(value)} selected={m.radius === value}
          onPress={() => { m.setRadius(value); close(); }} />)}
    </BottomSheet>
    <BottomSheet title={demo ? "Chọn vị trí demo" : "Vị trí tìm kiếm"} visible={loc.visible}
      onClose={demo ? () => setChoosing(false) : dismiss}
      description={demo || denied ? undefined : status === "disabled" ? "GPS đang tắt. Hãy bật dịch vụ vị trí hoặc chọn một điểm trên bản đồ."
        : status === "outside" ? "NearEdu hiện hỗ trợ tìm gia sư tại Việt Nam. Bạn có thể chọn một vị trí trên bản đồ để tiếp tục."
        : status === "failed" ? "Không lấy được tọa độ. Bạn có thể thử lại hoặc ghim vị trí."
        : "Dùng vị trí một lần để tìm gia sư quanh bạn. Bạn cũng có thể tự chọn điểm tìm kiếm."}>
      {demo ? null : denied ? <PermissionState compact icon="location-outline" title="Chưa có quyền vị trí"
        description="Cấp quyền để tìm gia sư gần bạn hoặc ghim điểm mà không cần GPS."
        primaryAction={blocked ? { label: "Mở cài đặt", onPress: loc.openSettings }
          : { label: "Thử lại", onPress: () => loc.locate(true) }}
        secondaryAction={{ label: "Ghim trên bản đồ", onPress: manual }} /> : <>
        {status === "checking" ? <Loading label="Đang định vị…" /> :
          <Button title={status === "disabled" || status === "failed" || status === "outside" ? "Thử lại GPS" : "Dùng vị trí hiện tại"}
            onPress={() => loc.locate(true)} />}
        <Button variant="outline" title="Ghim trên bản đồ" onPress={manual} />
      </>}
      {__DEV__ && !!loc.areas?.length && (demo ? loc.areas.slice(0, 3).map(area =>
        <Button key={area.areaId} variant="outline" title={area.label}
          onPress={() => { setChoosing(false); loc.choose(area.approximatePoint, area); }} />)
        : <Button variant="ghost" title="Chọn vị trí demo" onPress={() => setChoosing(true)} />)}
    </BottomSheet>
  </>;
}
