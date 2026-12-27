import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type RefObject } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { longDate, toDayPhrase, type DayKey } from '../date';
import { parseMacroInput as parse, sanitizeMacroInput as sanitize } from '../macroInput';
import type { Totals } from '../storage';
import { LINE, lift, type MacroKey, MACROS, NUMBERS, primary, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { BrandTitle } from './AppLogo';
import { SavedFoodLink } from './FoodPicker';
import { MacroField } from './MacroField';
import { TargetsIcon } from './TargetsSheet';

type Draft = Record<MacroKey, string>;

const EMPTY_DRAFT: Draft = { c: '', p: '', f: '' };

type Props = {
  /** The day it adds to: the one whose cards are showing. */
  day: DayKey;
  today: DayKey;
  /** Runner fueling sets today's targets: its footsteps show in the button. */
  runnerSets: boolean;
  targetsLabel: string;
  onAdd: (values: Totals) => void;
  /** Opens the saved foods, to add from there. */
  onSavedFoods: () => void;
  onScan: () => void;
  onSearch: () => void;
  onTargets: () => void;
  onMenu: (button: RefObject<View | null>) => void;
};

/**
 * The top of the main screen: its title and buttons, and the fields to add
 * food. It stays put while the days' cards slide under it, and what's typed
 * stays too; only the button's words say which day it goes to.
 */
export function AddPanel({
  day,
  today,
  runnerSets,
  targetsLabel,
  onAdd,
  onSavedFoods,
  onScan,
  onSearch,
  onTargets,
  onMenu,
}: Props) {
  const { c, isDark } = useTheme();
  const menuButton = useRef<View>(null);
  const carbRef = useRef<TextInput>(null);
  const proteinRef = useRef<TextInput>(null);
  const fatRef = useRef<TextInput>(null);
  const refs: Record<MacroKey, RefObject<TextInput | null>> = { c: carbRef, p: proteinRef, f: fatRef };

  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const canAdd = parse(draft.c) + parse(draft.p) + parse(draft.f) > 0;
  const addColors = primary(c, canAdd);

  const handleAdd = () => {
    if (!canAdd) return;
    onAdd({ c: parse(draft.c), p: parse(draft.p), f: parse(draft.f) });
    setDraft(EMPTY_DRAFT);
    Keyboard.dismiss();
  };

  /** Puts the keyboard away first: these all open something over the page. */
  const leaving = (open: () => void) => () => {
    Keyboard.dismiss();
    open();
  };

  const round = ({ pressed }: { pressed: boolean }) => [
    styles.menuButton,
    lift(isDark),
    { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
  ];

  return (
    <>
      <View style={styles.header}>
        {/* The date sits below the title and buttons, so it has the full
            width and stays on one line on a small phone. */}
        <View style={styles.headerRow}>
          <AppTitle />
          {/* Scanning a label, and the targets sheet (Daily Targets and Runner
              fueling), also get their own buttons, so each is one tap from the
              main screen instead of two. */}
          <Pressable
            onPress={leaving(onScan)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Scan a label"
            style={(state) => [round(state), styles.headerGap]}
          >
            <Ionicons name="scan-outline" size={20} color={c.text} />
          </Pressable>
          <Pressable
            onPress={leaving(onTargets)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={targetsLabel}
            style={(state) => [round(state), styles.headerGap]}
          >
            {/* The target, with footsteps in it while today's targets are Runner fueling's. */}
            <TargetsIcon color={c.text} runner={runnerSets} />
          </Pressable>
          <Pressable
            ref={menuButton}
            onPress={leaving(() => onMenu(menuButton))}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Menu"
            style={round}
          >
            <Ionicons name="menu" size={22} color={c.text} />
          </Pressable>
        </View>
        <Text style={[styles.subtitle, { color: c.muted }]}>{longDate(today)}</Text>
      </View>

      <View style={styles.fields}>
        {MACROS.map((m, i) => (
          <View key={m.key} style={[styles.field, i < MACROS.length - 1 && styles.fieldGap]}>
            <MacroField
              ref={refs[m.key]}
              letter={m.name}
              name={m.name}
              color={c.macro[m.key]}
              value={draft[m.key]}
              onChangeText={(value) => setDraft((prev) => ({ ...prev, [m.key]: sanitize(value) }))}
            />
          </View>
        ))}
      </View>

      <View style={styles.quickRow}>
        <SavedFoodLink onOpen={leaving(onSavedFoods)} />
        <Pressable
          onPress={leaving(onSearch)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Smart Search"
          style={({ pressed }) => [styles.searchLink, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="sparkles-outline" size={15} color={c.muted} />
          <Text style={[styles.searchLabel, { color: c.muted }]}>Smart Search</Text>
          <Ionicons name="chevron-forward" size={13} color={c.faint} />
        </Pressable>
      </View>

      <Pressable
        onPress={handleAdd}
        disabled={!canAdd}
        accessibilityRole="button"
        accessibilityLabel={day === today ? 'Add to daily totals' : `Add to ${toDayPhrase(day, today)}`}
        style={({ pressed }) => [
          styles.addButton,
          { backgroundColor: addColors.fill, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Ionicons name="add" size={21} color={addColors.ink} />
        <Text style={[styles.addLabel, { color: addColors.ink }]}>Add to {toDayPhrase(day, today)}</Text>
      </Pressable>
    </>
  );
}

/**
 * "Only Macros", with the logo for the M, as big as fits beside the buttons up
 * to TITLE_SIZE. A hidden copy at full size is measured against the room there
 * is, so it's the phone's own font deciding: only a phone too narrow for it
 * gets it smaller.
 */
function AppTitle() {
  const { c } = useTheme();
  const [room, setRoom] = useState(0);
  const [full, setFull] = useState(0);
  const size = fitTitle(room, full);
  return (
    <View style={styles.titleRoom} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      <View
        style={{ opacity: size ? 1 : 0, alignSelf: 'flex-start' }}
        accessible
        accessibilityRole="header"
        accessibilityLabel="Only Macros"
      >
        <BrandTitle size={size || TITLE_SIZE} color={c.text} />
      </View>
      <View
        style={styles.titleMeasure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View onLayout={(e) => setFull(e.nativeEvent.layout.width)}>
          <BrandTitle size={TITLE_SIZE} color="transparent" />
        </View>
      </View>
    </View>
  );
}

/** The main screen title's size wherever it fits. */
const TITLE_SIZE = 34;
/** The least space kept between the title and the first button. */
const TITLE_GAP = 10;

/**
 * The title's size: TITLE_SIZE, or smaller in proportion where `room` (the
 * width beside the buttons) is less than its width at TITLE_SIZE (`full`)
 * plus the gap. 0 until both are measured.
 */
function fitTitle(room: number, full: number): number {
  if (room <= 0 || full <= 0) return 0;
  return Math.max(20, Math.min(TITLE_SIZE, Math.floor((TITLE_SIZE * (room - TITLE_GAP)) / full)));
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 4,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // All the row's width beside the buttons; clipped so the measuring copy
  // never widens the page.
  titleRoom: { flex: 1, overflow: 'hidden' },
  titleMeasure: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 1000,
    opacity: 0,
    alignItems: 'flex-start',
  },
  headerGap: { marginRight: 8 },
  subtitle: { fontSize: 15, fontWeight: '500' },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  fields: { flexDirection: 'row' },
  field: { flex: 1 },
  fieldGap: { marginRight: SPACE.cards },
  quickRow: {
    marginTop: 12,
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  // Matches the Saved food button beside it.
  searchLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 4 },
  searchLabel: { fontSize: 14, fontWeight: '600' },
  addButton: {
    marginTop: 12,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addLabel: TEXT.button,
});
