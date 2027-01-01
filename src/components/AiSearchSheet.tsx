import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type { DayKey } from '../date';
import type { FoodsStore } from '../foods';
import { aiSearch, type AiReport } from '../premium/aiSearch';
import { basisLine } from '../premium/basis';
import { EXAMPLE_QUERY, EXAMPLE_REPORT } from '../premium/example';
import type { Totals } from '../storage';
import { formatGrams, formatNumber, inset, LINE, NUMBERS, primary, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { entryStyles, FoodEntryForm, type Prefill } from './FoodEntryForm';
import { InfoButton } from './InfoButton';
import { PremiumOffer } from './PremiumOffer';
import { Sheet } from './Sheet';
import { DoneTextInput } from './DoneTextInput';

type Props = {
  visible: boolean;
  onClose: () => void;
  today: DayKey;
  /** The day it starts on: the one showing on the main screen. */
  startDay: DayKey;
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

const MAX_QUERY = 200;

const HOW_TO: [label: string, line: string][] = [
  ['Food', 'Type it how you’d say it.'],
  ['Brand', 'Like Chobani or Ben & Jerry’s.'],
  ['Amount', '2 slices, 6 oz, half a pint.'],
  ['Restaurant', 'Name and town, if it’s local.'],
];

/** The (?) beside the title: what to type, and what happens with it. */
function HowToSearch() {
  const { c } = useTheme();
  return (
    <InfoButton title="What to Type">
      {HOW_TO.map(([label, line]) => (
        <View key={label} style={styles.howRow}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.howLabel, { color: c.text }]}>{label}</Text>
          <Text style={[styles.howLine, { color: c.muted }]}>{line}</Text>
        </View>
      ))}
      <View style={[styles.howDivider, { backgroundColor: c.border }]} />
      <Text style={[styles.howAfter, { color: c.muted }]}>
        The app looks it up and fills in the macros. Tap Details to see where they came from.
      </Text>
    </InfoButton>
  );
}

/** This few searches left is worth saying without being asked. */
const FEW_LEFT = 10;

/**
 * Where an answer's macros came from, in one line right under them. How it was
 * worked out and its sources are a tap away.
 */
function AnswerNote({ report, usage }: { report: AiReport; usage?: { used: number; limit: number } | null }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.result}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${basisLine(report)}. Details`}
        style={styles.noteRow}
      >
        <Text numberOfLines={1} style={[styles.basis, { color: c.text }]}>{basisLine(report)}</Text>
        <View style={styles.noteToggle}>
          <Text style={[styles.noteToggleText, { color: c.muted }]}>{open ? 'Hide' : 'Details'}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={c.muted} />
        </View>
      </Pressable>
      {open ? (
        <>
          <Text style={[styles.explanation, { color: c.muted }]}>{report.explanation}</Text>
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
          <Text style={[styles.fine, { color: c.muted }]}>Check it against the package.</Text>
          {usage ? (
            <Text style={[styles.fine, { color: c.muted }]}>
              {usage.used} of {usage.limit} searches used this month
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/**
 * Premium: describe what you ate in your own words, and Claude works out the
 * macros, from the real label when it can find one. The answer fills the same
 * editable form as a scanned label, so a wrong guess is easy to fix.
 */
export function AiSearchSheet({
  visible,
  onClose,
  today,
  startDay,
  onAdd,
  foods,
  onNeedPremium,
  locked,
  onChanged,
}: Props) {
  const { c, isDark } = useTheme();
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

  const canSearch = !searching && query.trim().length >= 2;

  if (locked) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Smart Search" info={<HowToSearch />} closeLabel="Close">
        <LockedSearch key={opened} visible={visible} onChanged={onChanged} />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Smart Search" info={<HowToSearch />}>
      <FoodEntryForm
        key={opened}
        today={today}
        startDay={startDay}
        foods={foods}
        onAdd={onAdd}
        prefill={prefill}
        prefillId={prefillId}
        sourceNoun="estimate"
        note={report ? <AnswerNote key={prefillId} report={report} usage={usage} /> : null}
        onAdded={() => {
          setReport(null);
          setQuery('');
        }}
        top={
          <View style={[entryStyles.card, inset(c, isDark)]}>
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
                  { color: c.text, backgroundColor: c.surface, borderColor: c.border },
                ]}
              />
              <Pressable
                onPress={() => void search()}
                disabled={!canSearch}
                accessibilityRole="button"
                accessibilityLabel="Search"
                style={({ pressed }) => [
                  styles.go,
                  {
                    backgroundColor: primary(c, canSearch).fill,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="sparkles" size={20} color={primary(c, canSearch).ink} />
              </Pressable>
            </View>

            {searching ? (
              <View style={styles.status}>
                <ActivityIndicator size="small" color={c.muted} />
                <Text style={[styles.statusText, { color: c.muted }]}>
                  Looking it up…
                </Text>
              </View>
            ) : error ? (
              <View style={styles.status}>
                <Ionicons name="alert-circle-outline" size={16} color={c.macro.c} style={styles.lineIcon} />
                <Text style={[styles.statusText, { color: c.muted }]}>{error}</Text>
              </View>
            ) : null}

            {usage && usage.limit - usage.used <= FEW_LEFT ? (
              <Text style={[styles.usage, { color: c.muted }]}>
                {Math.max(0, usage.limit - usage.used)} {usage.limit - usage.used === 1 ? 'search' : 'searches'} left this month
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
  const { c, isDark } = useTheme();
  const [query, setQuery] = useState(EXAMPLE_QUERY);
  const [nudged, setNudged] = useState(false);
  const r = EXAMPLE_REPORT;
  const per = r.per_serving;

  return (
    <>
      <Text style={[styles.lockedEyebrow, { color: c.muted }]}>Premium</Text>
      <Text style={[styles.lockedHeadline, { color: c.text }]}>Type what you ate.{'\n'}Get the macros.</Text>

      <View style={[entryStyles.card, inset(c, isDark)]}>
        <Text style={[styles.cardLabel, { color: c.muted }]}>Example Search</Text>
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
              { color: c.text, backgroundColor: c.surface, borderColor: c.border },
            ]}
          />
          <Pressable
            onPress={() => setNudged(true)}
            accessibilityRole="button"
            accessibilityLabel="Search"
            style={({ pressed }) => [styles.go, { backgroundColor: c.accent, opacity: pressed ? 0.8 : 1 }]}
          >
            <Ionicons name="sparkles" size={20} color={c.onAccent} />
          </Pressable>
        </View>

        {nudged ? (
          <View style={styles.status}>
            <Ionicons name="lock-closed-outline" size={15} color={c.text} style={styles.lineIcon} />
            <Text style={[styles.statusText, { color: c.text }]}>
              Premium only.
            </Text>
          </View>
        ) : null}

      </View>

      <View style={[entryStyles.card, inset(c, isDark)]}>
        <Text style={[TEXT.label, { color: c.muted }]}>
          What It Fills In · {r.serving_size}
        </Text>
        <Text style={[styles.foodName, { color: c.text }]}>{r.food_name}</Text>
        <View style={styles.totalRow}>
          <Text style={[styles.totalMacros, { color: c.text }]}>
            <Text style={{ color: c.macro.c }}>{formatGrams(per.carbs_g)}C</Text>{'  '}
            <Text style={{ color: c.macro.p }}>{formatGrams(per.protein_g)}P</Text>{'  '}
            <Text style={{ color: c.macro.f }}>{formatGrams(per.fat_g)}F</Text>
          </Text>
          <Text style={[styles.totalKcal, { color: c.muted }]}>
            {formatNumber(per.calories)}
            <Text style={[styles.unit, { color: c.faint }]}> kcal</Text>
          </Text>
        </View>
        <AnswerNote report={r} />
        <Text style={[styles.after, { color: c.muted }]}>
          Add it or save it.
        </Text>
      </View>

      <View style={styles.alsoRow}>
        <Ionicons name="star-outline" size={15} color={c.muted} style={styles.lineIcon} />
        <Text style={[styles.alsoText, { color: c.muted }]}>
          Plus Meals & Recipes, Daily Targets and Runner fueling.
        </Text>
      </View>

      <PremiumOffer visible={visible} premium={false} managementUrl={null} onChanged={onChanged} />
    </>
  );
}

const styles = StyleSheet.create({
  howRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  howLabel: { ...TEXT.row, width: 92 },
  howLine: { ...TEXT.hint, flex: 1, lineHeight: 20 },
  howDivider: { height: LINE, marginTop: 16, marginBottom: 12 },
  howAfter: TEXT.hint,
  lockedEyebrow: { ...TEXT.label, marginTop: 4, paddingHorizontal: 4 },
  lockedHeadline: { fontSize: 24, fontWeight: '700', letterSpacing: -0.4, marginTop: 4, paddingHorizontal: 4 },
  /** The quiet line over a card's field. */
  cardLabel: { ...TEXT.label, marginBottom: 8 },
  exampleInput: { minHeight: 88 },
  foodName: { ...TEXT.row, marginTop: 4 },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
  },
  totalMacros: { flexShrink: 1, fontSize: 21, fontWeight: '700', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  totalKcal: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  unit: { fontSize: 12, fontWeight: '600' },
  after: { ...TEXT.hint, marginTop: 8 },
  alsoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: SPACE.section,
    paddingHorizontal: 4,
  },
  alsoText: { ...TEXT.hint, flex: 1 },
  /** Centers a small icon on the first line of the text beside it. */
  lineIcon: { marginTop: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: SIZE.field,
    maxHeight: 110,
    borderRadius: RADIUS.field,
    borderWidth: LINE,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    fontWeight: '500',
  },
  go: {
    width: SIZE.field,
    height: SIZE.field,
    borderRadius: RADIUS.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 12 },
  statusText: { ...TEXT.hint, flex: 1 },
  // Everything under the explanation sits 8 apart, half of it the links' tap room.
  result: { marginTop: 12 },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  noteToggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  noteToggleText: TEXT.label,
  basis: { ...TEXT.row, flexShrink: 1 },
  explanation: { ...TEXT.hint, marginTop: 8, marginBottom: 4 },
  source: { ...TEXT.hint, paddingVertical: 4, textDecorationLine: 'underline' },
  fine: { ...TEXT.fine, marginTop: 4 },
  usage: { ...TEXT.fine, fontVariant: ['tabular-nums'], marginTop: 8 },
});
