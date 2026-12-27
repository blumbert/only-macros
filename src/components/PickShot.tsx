import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { amountText } from '../meals';
import { scale } from '../nutrition/parseLabel';
import { EXAMPLE_FOODS } from '../premium/mealsExample';
import { inset, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';
import { PickRow } from './PickRow';

const PICKS = [
  { id: 'ex-berries', servings: 1 },
  { id: 'ex-egg', servings: 3 },
];

/** What's New's picture of ticking several saved foods, with the button that adds them. */
export function PickShot({ width, gutter }: { width: number; gutter: number }) {
  const { c, isDark } = useTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width, paddingHorizontal: gutter }}
    >
      <View style={[styles.list, inset(c, isDark)]}>
        {PICKS.map(({ id, servings }, i) => {
          const food = EXAMPLE_FOODS.find((f) => f.id === id)!;
          return (
            <PickRow
              key={id}
              food={{ ...food, ...scale(food, servings), note: amountText(servings, food.serving) }}
              ticked
              servings={String(servings)}
              amount={servings}
              first={i === 0}
              onToggle={() => {}}
              onServings={() => {}}
            />
          );
        })}
      </View>
      <View style={[styles.button, { backgroundColor: c.accent }]}>
        <Ionicons name="add" size={21} color={c.onAccent} />
        <Text style={[TEXT.button, { color: c.onAccent }]}>Add to today</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: RADIUS.card, paddingHorizontal: SPACE.cardX },
  button: {
    marginTop: SPACE.cards,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
