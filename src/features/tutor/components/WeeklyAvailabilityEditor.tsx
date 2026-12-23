import { makeStyles, useColors } from "@/shared/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet, Button, Card, IconButton } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import { type Interval } from "@/services/tutorRules";
import { bookingDurations } from "@/services/bookingRules";
import type { Weekday } from "@/types/common";
import { clockLabel, intervalError, replaceSlot } from "../utils/setup";
import { useSetupStyles } from "./setupStyles";

const week: Weekday[] = [1,2,3,4,5,6,7];
const dayName = (day: Weekday) => day === 7 ? "Chủ nhật" : "Thứ " + (day + 1);
type Props = { slots: readonly Interval[]; change: (slots: Interval[]) => void };
type Editor = { day: Weekday; index: number };

function SlotEditor({ slots, change, close, day, index }: Props & Editor & { close: () => void }) {
  const s = useSetupStyles();
  const u = useExtraStyles();
  const current = slots[index];
  const [start, setStart] = useState(current?.startMinute);
  const [end, setEnd] = useState(current?.endMinute);
  const [field, setField] = useState<"start" | "end">("start");
  const complete = start !== undefined && end !== undefined;
  const next = complete ? replaceSlot(slots, index, { weekday: day, startMinute: start, endMinute: end }) : [];
  const issue = intervalError(next);
  const choices = Array.from({length:48},(_,i)=>(field === "start" ? i : i+1)*30);
  return <BottomSheet visible title={dayName(day) + " · " + (current ? "Sửa giờ" : "Thêm giờ")} onClose={close}
    footer={<Button title={current ? "Lưu khung giờ" : "Thêm khung giờ"} style={s.primary} disabled={!complete || !!issue}
      onPress={() => { change(next); close(); }} />}>
    <View style={s.row}>
      {(["start","end"] as const).map(key => {
        const minute = key === "start" ? start : end;
        return <Pressable key={key} accessibilityRole="button" style={[u.picker, field === key && u.focus]}
          onPress={() => setField(key)}>
          <Text style={s.note}>{key === "start" ? "Bắt đầu" : "Kết thúc"}</Text>
          <Text style={s.title}>{minute === undefined ? "– – : – –" : clockLabel(minute)}</Text>
        </Pressable>;
      })}
    </View>
    {!!issue && <Text accessibilityRole="alert" style={s.error}>{issue}</Text>}
    {complete && !issue && end - start < Math.min(...bookingDurations) &&
      <Text style={s.warning}>Khung dưới 60 phút chưa đủ cho một buổi học.</Text>}
    <Text style={s.note}>Chọn giờ {field === "start" ? "bắt đầu" : "kết thúc"} · Giờ Việt Nam (UTC+7)</Text>
    <View style={s.wrap}>
      {choices.map(value => {
        const picked = (field === "start" ? start : end) === value;
        return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: picked }}
          style={[u.choice, picked && u.focus]} onPress={() => {
            if (field === "start") { setStart(value); setField("end"); }
            else setEnd(value);
          }}><Text style={u.link}>{clockLabel(value)}</Text></Pressable>;
      })}
    </View>
  </BottomSheet>;
}

export function WeeklyAvailabilityEditor({ slots, change }: Props) {
  const s = useSetupStyles();
  const u = useExtraStyles();
  const colors = useColors();
  const [edit, open] = useState<Editor>();
  return <Card style={s.card}>
    <Text style={s.title}>Lịch rảnh trong tuần</Text>
    <Text style={s.note}>Bấm + Thêm để chọn giờ. Chạm vào khung giờ để sửa.</Text>
    {week.map(day => <View key={day} style={u.day}>
      <Text style={u.label} accessibilityLabel={dayName(day)}>{day === 7 ? "CN" : "T" + (day + 1)}</Text>
      <View style={[s.fill, s.wrap]}>
        {slots.map((slot,index) => {
          if (slot.weekday !== day) return null;
          const label = clockLabel(slot.startMinute) + "–" + clockLabel(slot.endMinute);
          return <View key={label} style={u.slot}>
            <Pressable accessibilityRole="button" accessibilityLabel={"Sửa " + label} onPress={() => open({ day, index })}>
              <Text style={u.time}>{label}</Text>
            </Pressable>
            <IconButton accessibilityLabel={"Xóa " + label + " " + dayName(day)} style={u.remove}
              icon={<Ionicons name="close" size={17} color={colors.navy} />}
              onPress={() => change(replaceSlot(slots,index))} />
          </View>;
        })}
        <Pressable accessibilityRole="button" accessibilityLabel={"Thêm giờ " + dayName(day)}
          style={u.add} onPress={() => open({ day, index: -1 })}><Text style={u.link}>＋ Thêm</Text></Pressable>
      </View>
    </View>)}
    {!slots.length && <Text style={s.warning}>Chưa có lịch rảnh để học viên đặt buổi học.</Text>}
    {slots.some(t => t.endMinute - t.startMinute < 60) && <Text style={s.warning}>Khung dưới 60 phút chưa thể đặt học.</Text>}
    <Text style={s.note}>Buổi đã xác nhận vẫn giữ nguyên. Giờ bận khi học hoặc dạy sẽ được loại khỏi lịch đặt.</Text>
    {edit && <SlotEditor {...edit} slots={slots} change={change} close={() => open(undefined)} />}
  </Card>;
}

const useExtraStyles = makeStyles(colors => StyleSheet.create({
  day: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border, paddingTop: spacing.sm },
  label: { width: 28, color: colors.text, fontSize: typography.fontSize.sm, fontWeight: "700" },
  link: { color: colors.primaryDark, fontWeight: "600", fontSize: 13 },
  slot: { backgroundColor: colors.skyWash, borderRadius: radius.md, flexDirection: "row", alignItems: "center" },
  time: { paddingLeft: spacing.sm, paddingVertical: 10, fontSize: 13, color: colors.navy, fontWeight: "600" },
  remove: { minWidth: 34, minHeight: 36 },
  add: { borderRadius: radius.md, borderStyle: "dashed", borderColor: colors.primary, borderWidth: 1,
    minHeight: 36, justifyContent: "center", paddingHorizontal: spacing.sm },
  picker: { flex: 1, padding: spacing.smPlus, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  choice: { paddingVertical: spacing.smPlus, minWidth: 54, flexBasis: "21%", flexGrow: 1, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.md, alignItems: "center" },
  focus: { backgroundColor: colors.skyWash, borderColor: colors.primary },
}));
