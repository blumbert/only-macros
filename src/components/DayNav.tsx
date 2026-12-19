import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fromDayKey, type DayKey } from '../date';
import { lift, LINE, useTheme } from '../theme';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Today", "Yesterday", "Tomorrow", or the weekday, with the date under it. */
function dayName(day: DayKey, offset: number): { name: string; date: string } {
  const d = fromDayKey(day);
  const month = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const relative = offset === 0 ? 'Today' : offset === -1 ? 'Yesterday' : offset === 1 ? 'Tomorrow' : null;
  return relative
    ? { name: relative, date: `${WEEKDAYS_SHORT[d.getDay()]}, ${month}` }
    : { name: WEEKDAYS[d.getDay()], date: month };
}

/**
 * The day picker at the top of Daily Targets and Runner fueling: round arrow
 * buttons either side of the day's name and date. Tapping the name goes back
 * to today. `tag` is a label beside the date, such as the day's training.
 */
export function DayNav({
  day,
  offset,
  min,
  max,
  onOffset,
  tag,
}: {
  day: DayKey;
  offset: number;
  /** How far back and ahead it goes, in days from today. */
  min: number;
  max: number;
  onOffset: (offset: number) => void;
  tag?: { label: string; color: string; tint: boolean } | null;
}) {
  const { c, isDark } = useTheme();
  const { name, date } = dayName(day, offset);

  const arrow = (dir: -1 | 1) => {
    const disabled = dir < 0 ? offset <= min : offset >= max;
    return (
      <Pressable
        onPress={() => onOffset(offset + dir)}
        disabled={disabled}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? 'Previous day' : 'Next day'}
        style={({ pressed }) => [
          styles.arrow,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
          },
          lift(isDark),
        ]}
      >
        <Ionicons name={dir < 0 ? 'chevron-back' : 'chevron-forward'} size={18} color={c.text} />
      </Pressable>
    );
  };

  return (
    <View style={styles.row}>
      {arrow(-1)}
      <Pressable
        onPress={() => onOffset(0)}
        disabled={offset === 0}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${date}`}
        accessibilityHint={offset === 0 ? undefined : 'Goes back to today'}
        style={styles.middle}
      >
        <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
          {name}
        </Text>
        <View style={styles.sub}>
          <Text numberOfLines={1} style={[styles.date, { color: c.muted }]}>
            {date}
          </Text>
          {tag ? (
            <View
              style={[
                styles.tag,
                { backgroundColor: tag.tint ? `${tag.color}1F` : c.surfaceAlt },
              ]}
            >
              <Text numberOfLines={1} style={[styles.tagText, { color: tag.color }]}>
                {tag.label}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      {arrow(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  arrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: { flex: 1, alignItems: 'center' },
  name: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  date: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  tag: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
});
