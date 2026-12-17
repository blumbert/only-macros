import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Food } from '../foods';
import { parseMacroInput } from '../macroInput';
import { amountText, liveItem, type MealItem, type TodayRow } from '../meals';
import { useTheme } from '../theme';
import { MacroLine } from './MealEditor';
import { ServingsInput } from './ServingsInput';

/** The list under the macro fields: each thing in it, with its amount to change. */
export function TodayItems({
  rows,
  onChange,
  lookup,
  foods,
  recipeIds,
}: {
  rows: TodayRow[];
  onChange: (key: string, amount: string) => void;
  lookup: Map<string, MealItem>;
  foods: Food[];
  recipeIds: Set<string>;
}) {
  const { c } = useTheme();
  const servingOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of foods) if (f.serving) map.set(f.id, f.serving);
    return map;
  }, [foods]);

  if (rows.length === 0) return null;
  return (
    <View style={[styles.items, { backgroundColor: c.surface, borderColor: c.border }]}>
      {rows.map((row, i) => {
        const live = liveItem({ ...row, servings: parseMacroInput(row.amount) }, lookup);
        const amount = live.servings;
        const serving =
          amount <= 0
            ? null
            : recipeIds.has(row.ref)
              ? amount === 1
                ? '1 serving'
                : `${Math.round(amount * 1000) / 1000} servings`
              : servingOf.get(row.ref)
                ? amountText(amount, servingOf.get(row.ref))
                : null;
        return (
          <View
            key={row.key}
            style={[
              styles.item,
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
              amount <= 0 && styles.off,
            ]}
          >
            <View style={styles.text}>
              <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
                {live.name}
                {serving ? <Text style={[styles.serving, { color: c.faint }]}> {serving}</Text> : null}
              </Text>
              <MacroLine totals={{ c: live.c * amount, p: live.p * amount, f: live.f * amount }} small />
            </View>
            <ServingsInput value={row.amount} onChange={(value) => onChange(row.key, value)} compact noUnit allowZero />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  items: { marginTop: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  off: { opacity: 0.45 },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: '700' },
  serving: { fontSize: 13, fontWeight: '500' },
});
