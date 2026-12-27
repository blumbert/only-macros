import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Pickable } from '../meals';
import { LINE, useTheme } from '../theme';
import { FoodRow } from './SavedFoodForm';
import { ServingsInput } from './ServingsInput';

/**
 * A saved food that can be ticked. Ticked, it shows its numbers for `servings`
 * of it, with the servings to change underneath, then `children`.
 */
export function PickRow({
  food,
  ticked,
  servings,
  amount,
  first,
  onToggle,
  onServings,
  children,
}: {
  /** With the numbers and note to show. */
  food: Pickable;
  ticked: boolean;
  /** As typed. */
  servings: string;
  /** What counts while that's empty. */
  amount: number;
  first: boolean;
  onToggle: () => void;
  onServings: (value: string, amount: number) => void;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={!first && { borderTopWidth: LINE, borderTopColor: c.border }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: ticked }}
        accessibilityLabel={`Pick ${food.name}`}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons
          name={ticked ? 'checkmark-circle' : 'ellipse-outline'}
          size={TICK}
          color={ticked ? c.text : c.faint}
        />
        <FoodRow food={food} />
      </Pressable>
      {ticked ? (
        <View style={styles.more}>
          <ServingsInput value={servings} onChange={onServings} compact counts={amount} />
          {children}
        </View>
      ) : null}
    </View>
  );
}

const TICK = 24;
const GAP = 12;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP, paddingVertical: 12 },
  // Under the food's name.
  more: { marginLeft: TICK + GAP, paddingBottom: 12 },
});
