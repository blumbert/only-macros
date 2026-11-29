import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

type Props = { size?: number; color: string };

/**
 * Scan corners with lines of text inside: a label being scanned. Ionicons has
 * no such icon, so the lines are drawn over its scan frame, sized from the
 * icon so they stay in proportion at any size.
 */
export function ScanLabelIcon({ size = 20, color }: Props) {
  const line = { width: size * 0.45, height: size * 0.08, borderRadius: size * 0.04, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="scan-outline" size={size} color={color} style={{ position: 'absolute' }} />
      <View style={{ gap: size * 0.11 }}>
        <View style={line} />
        <View style={line} />
        <View style={line} />
      </View>
    </View>
  );
}
