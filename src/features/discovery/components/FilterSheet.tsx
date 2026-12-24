import { makeStyles } from "@/shared/theme/ThemeProvider";
import { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet, Button, SearchInput, Switch } from "@/shared/components";
import { radius, spacing, typography } from "@/shared/theme";
import type { StudyPeriod, Subject, TutorSearchFilter } from "@/types/domain";
import type { Discovery } from "../hooks/useDiscovery";
import { useFilterPreview } from "../hooks/useFilterPreview";
import { defaults, findSubjects, periods, priceOption, prices, toggle, type FilterValues } from "../utils/filters";
import { formatRadius } from "../utils/format";

export function Chip({ label, selected, onPress, wide }: {
  label: string; selected: boolean; onPress: () => void; wide?: boolean;
}) {
  const s = useStyles();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={[s.chip, wide && s.wide, selected && s.active]}>
    <Text style={[s.caption, selected && s.selected]}>{label}</Text>
  </Pressable>;
}

export function Subjects({ catalogue, ids, change, teaching }: {
  teaching?: boolean;
  catalogue: Pick<Discovery["subjects"], "items" | "loading" | "retry" | "error">; ids: readonly string[]; change: (ids: string[]) => void;
}) {
  const s = useStyles();
  const [term, search] = useState("");
  const [expanded, expand] = useState(false);
  const all = catalogue.items ?? [];
  const matches = findSubjects(all, term);
  const selected = all.filter(t => ids.includes(t.id));
  const groups = new Map<string, Subject[]>();
  for (const subject of matches) {
    if (ids.includes(subject.id)) continue;
    const category = subject.category?.name ?? "Khác";
    const group = groups.get(category) ?? [];
    group.push(subject);
    groups.set(category, group);
  }
  const chip = (item: Subject) => <Chip key={item.id} label={item.name} selected={ids.includes(item.id)}
    onPress={() => change(toggle(ids, item.id))} />;
  return <View style={s.section}>
    {!teaching && <Text style={s.title}>Môn học</Text>}
    <SearchInput value={term} onChangeText={search} accessibilityLabel="Tìm tên môn"
      placeholder="Tìm tên môn (VD: Toán, IELTS, Lập trình…)" loading={catalogue.loading}
      autoCorrect={false} style={s.input} fieldStyle={s.field} />
    {catalogue.error ? <Button size="sm" variant="outline" onPress={catalogue.retry} title="Tải lại danh sách môn" /> : <>
      <View style={s.wrap}>
        {!teaching && <Chip label="Tất cả" selected={!ids.length} onPress={() => change([])} />}
        {selected.map(chip)}
        {term.trim() ? matches.filter(t => !ids.includes(t.id)).map(chip)
          : !expanded && Array.from(groups.values(), group => chip(group[0]))}
      </View>
      {!!term.trim() && !matches.length && !catalogue.loading && <Text style={s.caption}>Không tìm thấy môn học.</Text>}
      {!term.trim() && expanded && Array.from(groups, ([name, items]) => <View style={s.section} key={name}>
        <Text style={s.category}>{name}</Text>
        <View style={s.wrap}>{items.map(chip)}</View>
      </View>)}
      {!term.trim() && all.length > 0 && <Pressable accessibilityRole="button" hitSlop={4} onPress={() => expand(!expanded)}>
        <Text style={s.link}>{expanded ? "Thu gọn" : "Xem tất cả (" + all.length + ")"}</Text>
      </Pressable>}
    </>}
  </View>;
}

const verified = "Chỉ hiện gia sư đã xác thực";

export function FilterSheet({ model, filter, close }: {
  model: Discovery; filter: TutorSearchFilter; close: () => void;
}) {
  const s = useStyles();
  const [draftFilter, setDraft] = useState(() => ({ ...model.appliedFilter }));
  const [resetKey, reset] = useState(0);
  const preview = useFilterPreview(filter, draftFilter);
  function update(changes: Partial<FilterValues>) {
    setDraft(old => ({ ...old, ...changes }));
  }
  function clear() {
    Keyboard.dismiss();
    reset(n => n + 1);
    setDraft({ ...defaults });
  }
  const footer = preview.error ? <Button title="Không đếm được kết quả · Thử lại" onPress={preview.retry} /> :
    <Button title={preview.loading ? "Đang kiểm tra…" : "Áp dụng bộ lọc (" + preview.count + " gia sư)"}
      loading={preview.loading} disabled={preview.count === undefined} size="lg"
      onPress={() => { Keyboard.dismiss(); model.apply(draftFilter); close(); }} />;
  return <BottomSheet visible title="Bộ lọc tìm kiếm" onClose={close} footer={footer}
    headerAction={<Pressable accessibilityRole="button" hitSlop={5} onPress={clear}><Text style={s.link}>Đặt lại</Text></Pressable>}>
    <Subjects key={resetKey} catalogue={model.subjects} ids={draftFilter.subjectIds}
      change={subjectIds => update({ subjectIds })} />
    <View style={s.section}>
      <Text style={s.title}>Bán kính quanh bạn</Text>
      <View style={s.wrap}>
        {([2000, 5000, 10000] as const).map(radiusM =>
          <Chip key={radiusM} wide label={formatRadius(radiusM)} selected={draftFilter.radiusM === radiusM}
            onPress={() => update({ radiusM })} />)}
      </View>
    </View>
    <View style={s.section}>
      <Text style={s.title}>Mức học phí / giờ</Text>
      <View style={s.wrap}>
        {prices.map(p => <Chip key={p.label} label={p.label} selected={priceOption(draftFilter) === p}
          onPress={() => update({ priceRange: p.range })} />)}
      </View>
    </View>
    <View style={s.section}>
      <Text style={s.title}>Khung giờ có thể học</Text>
      <View style={s.wrap}>
        {(Object.keys(periods) as StudyPeriod[]).map(key => <Chip key={key} label={periods[key]}
          selected={!!draftFilter.periods?.includes(key)}
          onPress={() => update({ periods: toggle(draftFilter.periods ?? [], key) })} />)}
      </View>
    </View>
    <View style={s.switch}>
      <Text style={s.label}>{verified}</Text>
      <Switch accessibilityLabel={verified} value={draftFilter.verifiedOnly}
        onValueChange={verifiedOnly => update({ verifiedOnly })} />
    </View>
  </BottomSheet>;
}

const useStyles = makeStyles(colors => StyleSheet.create({
  section: { gap: spacing.sm },
  title: { fontSize: typography.fontSize.md, fontWeight: "600", color: colors.text },
  input: { minHeight: 40, fontSize: typography.fontSize.sm, paddingHorizontal: spacing.sm },
  field: { backgroundColor: colors.background },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.smPlus,
    backgroundColor: colors.background, minHeight: 34, justifyContent: "center", maxWidth: "100%" },
  wide: { flexGrow: 1, flexBasis: 72, alignItems: "center", borderRadius: radius.lg, minHeight: 40 },
  active: { backgroundColor: colors.primaryAction, borderColor: colors.primary },
  caption: { fontSize: typography.fontSize.xs, color: colors.text, fontWeight: "500" },
  selected: { color: colors.white, fontWeight: "700" },
  link: { color: colors.primary, fontWeight: "600", fontSize: typography.fontSize.sm, paddingVertical: spacing.xs },
  category: { color: colors.textSecondary, fontSize: typography.fontSize.sm, fontWeight: "600" },
  switch: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  label: { flex: 1, color: colors.text, fontSize: typography.fontSize.sm },
}));
