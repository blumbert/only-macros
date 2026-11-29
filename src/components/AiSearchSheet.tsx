import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '../date';
import type { FoodsStore } from '../foods';
import { aiSearch, type AiReport } from '../premium/aiSearch';
import { EXAMPLE_QUERY, EXAMPLE_REPORT } from '../premium/example';
import type { Totals } from '../storage';
import { formatGrams, formatNumber, useTheme } from '../theme';
import { entryStyles, FoodEntryForm, type Prefill } from './FoodEntryForm';
import { PremiumOffer } from './PremiumOffer';
import { Sheet } from './Sheet';
import { DoneTextInput } from './DoneTextInput';

type Props = {
  visible: boolean;
  onClose: () => void;
  today: DayKey;
  onAdd: (day: DayKey, values: Totals, name?: string) => void;
  foods: FoodsStore;
  /** Re-reads the subscription, when a search finds it has lapsed. */
  onNeedPremium: () => void;
  /**
   * Not subscribed: the page shows a real example search and what it filled
   * in, with the plans underneath, instead of searching.
   */
  locked: boolean;
  /** Re-read the subscription after a purchase or restore made here. */
  onChanged: () => void;
};

export const BASIS: Record<AiReport['basis'], string> = {
  product_label: 'From the product’s own nutrition label',
  similar_products: 'Estimated from similar products',
  general_knowledge: 'Estimated from typical values',
};

const MAX_QUERY = 200;

/**
 * Premium: describe what you ate in your own words, and Claude works out the
 * macros, from the real label when it can find one. The answer fills the same
 * editable form as a scanned label, so a wrong guess is easy to fix.
 */
export function AiSearchSheet({
  visible,
  onClose,
  today,
  onAdd,
  foods,
  onNeedPremium,
  locked,
  onChanged,
}: Props) {
  const { c } = useTheme();
  const [opened, setOpened] = useState(0);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AiReport | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [prefillId, setPrefillId] = useState(0);
  // Only the latest search may land: a slow answer to an abandoned one mustn't
  // overwrite the form.
  const generation = useRef(0);

  const search = async () => {
    const q = query.trim();
    if (q.length < 2 || searching) return;
    const mine = ++generation.current;
    setSearching(true);
    setError(null);
    setReport(null);
    const result = await aiSearch(q);
    if (mine !== generation.current) return;
    setSearching(false);
    if (!result.ok) {
      setError(result.message);
      if (result.reason === 'not_subscribed') onNeedPremium();
      return;
    }
    const r = result.report;
    setReport(r);
    setUsage({ used: result.used, limit: result.limit });
    setPrefill({
      perServing: { c: r.per_serving.carbs_g, p: r.per_serving.protein_g, f: r.per_serving.fat_g },
      servings: r.servings,
      name: r.food_name,
      servingSize: r.serving_size,
      kcal: r.per_serving.calories || undefined,
    });
    setPrefillId((n) => n + 1);
  };

  // A fresh page every time the sheet opens. Keyed on `visible` rather than
  // the Modal's onShow, which react-native-web doesn't reliably fire.
  useEffect(() => {
    if (!visible) return;
    generation.current++;
    setOpened((n) => n + 1);
    setQuery('');
    setSearching(false);
    setError(null);
    setReport(null);
    setPrefill(null);
  }, [visible]);

  if (locked) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Smart Search" closeLabel="Close">
        <LockedSearch key={opened} visible={visible} onChanged={onChanged} />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Smart Search">
      <FoodEntryForm
        key={opened}
        today={today}
        foods={foods}
        onAdd={onAdd}
        prefill={prefill}
        prefillId={prefillId}
        sourceNoun="estimate"
        onAdded={() => {
          setReport(null);
          setQuery('');
        }}
        top={
          <View style={[entryStyles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[entryStyles.hint, entryStyles.hintTop, { color: c.muted }]}>
              Describe what you had, with the brand and amount if you know them, e.g. &ldquo;half
              a quart of Hornstra Farms Cow Tracks ice cream&rdquo;.
            </Text>
            <View style={styles.searchRow}>
              <DoneTextInput
                value={query}
                onChangeText={(t) => setQuery(t.slice(0, MAX_QUERY))}
                placeholder="What did you eat?"
                placeholderTextColor={c.faint}
                selectionColor={c.text}
                multiline
                blurOnSubmit
                returnKeyType="search"
                onSubmitEditing={() => void search()}
                accessibilityLabel="Describe what you ate"
                style={[
                  styles.input,
                  { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border },
                ]}
              />
              <Pressable
                onPress={() => void search()}
                disabled={searching || query.trim().length < 2}
                accessibilityRole="button"
                accessibilityLabel="Search"
                style={({ pressed }) => [
                  styles.go,
                  {
                    backgroundColor: c.accent,
                    opacity: searching || query.trim().length < 2 ? 0.35 : pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons name="sparkles" size={20} color={c.onAccent} />
              </Pressable>
            </View>

            {searching ? (
              <View style={styles.status}>
                <ActivityIndicator size="small" color={c.muted} />
                <Text style={[styles.statusText, { color: c.muted }]}>
                  Looking it up… this can take half a minute.
                </Text>
              </View>
            ) : error ? (
              <View style={styles.status}>
                <Ionicons name="alert-circle-outline" size={16} color={c.macro.c} />
                <Text style={[styles.statusText, { color: c.muted }]}>{error}</Text>
              </View>
            ) : report ? (
              <View style={styles.result}>
                <Text style={[styles.basis, { color: c.text }]}>{BASIS[report.basis]}</Text>
                <Text style={[styles.statusText, { color: c.muted }]}>{report.explanation}</Text>
                {report.sources.slice(0, 3).map((s) => (
                  <Text
                    key={s.url}
                    onPress={() => void Linking.openURL(s.url)}
                    accessibilityRole="link"
                    numberOfLines={1}
                    style={[styles.source, { color: c.muted }]}
                  >
                    {s.title || s.url}
                  </Text>
                ))}
                <Text style={[styles.check, { color: c.faint }]}>
                  An estimate — check it against the package when you have it.
                </Text>
              </View>
            ) : null}

            {usage ? (
              <Text style={[styles.usage, { color: c.faint }]}>
                {usage.used} of {usage.limit} smart searches used this month
              </Text>
            ) : null}
          </View>
        }
      />
    </Sheet>
  );
}

/**
 * Smart Search for someone not subscribed: the same page, showing one real
 * search and what it found, so it's plain what Premium gets you. Typing works,
 * but searching points to the plans underneath instead of calling the server.
 */
function LockedSearch({ visible, onChanged }: { visible: boolean; onChanged: () => void }) {
  const { c } = useTheme();
  const [query, setQuery] = useState(EXAMPLE_QUERY);
  const [nudged, setNudged] = useState(false);
  const r = EXAMPLE_REPORT;
  const per = r.per_serving;

  return (
    <>
      <Text style={[styles.lockedEyebrow, { color: c.muted }]}>PREMIUM</Text>
      <Text style={[styles.lockedHeadline, { color: c.text }]}>Type what you ate.{'\n'}Get the macros.</Text>
      <Text style={[styles.lockedIntro, { color: c.muted }]}>
        Describe any food in your own words, a restaurant meal, a brand or something homemade, and
        Smart Search looks up its macros, from the real nutrition label when it can find one.
      </Text>

      <View style={[entryStyles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.searchRow}>
          <DoneTextInput
            value={query}
            onChangeText={(t) => {
              setQuery(t.slice(0, MAX_QUERY));
              setNudged(false);
            }}
            placeholder="What did you eat?"
            placeholderTextColor={c.faint}
            selectionColor={c.text}
            multiline
            blurOnSubmit
            returnKeyType="search"
            onSubmitEditing={() => setNudged(true)}
            accessibilityLabel="Describe what you ate"
            // Room for the whole example: the web never grows a multiline field to fit.
            style={[
              styles.input,
              styles.exampleInput,
              { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border },
            ]}
          />
          <Pressable
            onPress={() => setNudged(true)}
            accessibilityRole="button"
            accessibilityLabel="Search"
            style={({ pressed }) => [styles.go, { backgroundColor: c.accent, opacity: pressed ? 0.75 : 1 }]}
          >
            <Ionicons name="sparkles" size={20} color={c.onAccent} />
          </Pressable>
        </View>

        {nudged ? (
          <View style={styles.status}>
            <Ionicons name="lock-closed-outline" size={15} color={c.macro.p} />
            <Text style={[styles.statusText, { color: c.text }]}>
              Smart Search comes with Premium. Subscribe below to look up your own food.
            </Text>
          </View>
        ) : null}

        <View style={styles.result}>
          <View style={[styles.exampleTag, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
            <Text style={[styles.exampleTagText, { color: c.muted }]}>EXAMPLE SEARCH</Text>
          </View>
          <Text style={[styles.basis, { color: c.text }]}>{BASIS[r.basis]}</Text>
          <Text style={[styles.statusText, { color: c.muted }]}>{r.explanation}</Text>
          {r.sources.map((s) => (
            <Text
              key={s.url}
              onPress={() => void Linking.openURL(s.url)}
              accessibilityRole="link"
              numberOfLines={1}
              style={[styles.source, { color: c.muted }]}
            >
              {s.title}
            </Text>
          ))}
        </View>
      </View>

      <View style={[entryStyles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[entryStyles.eyebrow, { color: c.muted }]}>
          WHAT IT FILLS IN · {r.serving_size.toUpperCase()}
        </Text>
        <Text style={[styles.foodName, { color: c.text }]}>{r.food_name}</Text>
        <View style={styles.totalRow}>
          <Text style={[styles.totalMacros, { color: c.text }]}>
            <Text style={{ color: c.macro.c }}>{formatGrams(per.carbs_g)}C</Text>{'  '}
            <Text style={{ color: c.macro.p }}>{formatGrams(per.protein_g)}P</Text>{'  '}
            <Text style={{ color: c.macro.f }}>{formatGrams(per.fat_g)}F</Text>
          </Text>
          <Text style={[styles.totalKcal, { color: c.text }]}>
            {formatNumber(per.calories)}
            <Text style={[styles.unit, { color: c.faint }]}> kcal</Text>
          </Text>
        </View>
        <Text style={[entryStyles.hint, { color: c.faint }]}>
          Ready to check and add to your day, or save to your foods.
        </Text>
      </View>

      <View style={styles.alsoRow}>
        <Ionicons name="footsteps-outline" size={15} color={c.muted} />
        <Text style={[styles.alsoText, { color: c.muted }]}>
          Premium also includes Runner fueling: daily targets that move with your training.
        </Text>
      </View>

      <PremiumOffer visible={visible} premium={false} managementUrl={null} onChanged={onChanged} />
    </>
  );
}

const styles = StyleSheet.create({
  lockedEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: 4, paddingHorizontal: 4 },
  lockedHeadline: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, marginTop: 4, paddingHorizontal: 4 },
  lockedIntro: { fontSize: 14, fontWeight: '500', lineHeight: 20, marginTop: 8, paddingHorizontal: 4 },
  exampleTag: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: 4,
  },
  exampleTagText: { fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  exampleInput: { minHeight: 88 },
  foodName: { fontSize: 16, fontWeight: '700', marginTop: 8 },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 },
  totalMacros: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  totalKcal: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 12, fontWeight: '600' },
  alsoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 16, paddingHorizontal: 4 },
  alsoText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 18 },
  searchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    maxHeight: 110,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    fontWeight: '500',
  },
  go: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 12 },
  statusText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 18 },
  result: { marginTop: 12, gap: 4 },
  basis: { fontSize: 13, fontWeight: '700' },
  source: { fontSize: 12, fontWeight: '600', textDecorationLine: 'underline', marginTop: 2 },
  check: { fontSize: 11, fontWeight: '500', marginTop: 6 },
  usage: { fontSize: 11, fontWeight: '600', marginTop: 10 },
});
