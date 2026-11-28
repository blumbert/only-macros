import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { useTestChannel, versionLabel } from '../updates';
import { PremiumOffer } from './PremiumOffer';
import { Sheet } from './Sheet';

type Props = {
  visible: boolean;
  onClose: () => void;
  premium: boolean;
  managementUrl: string | null;
  /** Re-read the subscription after a purchase or restore. */
  onChanged: () => void;
};

/**
 * The Premium page: what Premium unlocks, then the plans. Label scanning,
 * saved foods and everything else stay free; existing users keep Runner
 * fueling free too.
 */
export function PaywallSheet({ visible, onClose, premium, managementUrl, onChanged }: Props) {
  const { c } = useTheme();

  return (
    <Sheet visible={visible} onClose={onClose} title="Premium" closeLabel="Close">
      {premium ? (
        <Text style={[styles.headline, { color: c.text }]}>You’re on Premium</Text>
      ) : (
        <>
          <Text style={[styles.eyebrow, { color: c.muted }]}>ONLY MACROS PREMIUM</Text>
          <Text style={[styles.headline, { color: c.text }]}>Type what you ate.{'\n'}Get the macros.</Text>
        </>
      )}

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.perk}>
          <Ionicons name="sparkles" size={20} color={c.macro.p} style={styles.perkIcon} />
          <View style={styles.perkText}>
            <Text style={[styles.perkTitle, { color: c.text }]}>Smart Search</Text>
            <Text style={[styles.perkBody, { color: c.muted }]}>
              Describe anything you ate in your own words, a restaurant meal, a brand or something
              homemade, and AI finds its macros, from the real nutrition label when it can. 60
              searches a month.
            </Text>
          </View>
        </View>
        <View style={[styles.perk, styles.perkGap]}>
          <Ionicons name="footsteps" size={20} color={c.macro.p} style={styles.perkIcon} />
          <View style={styles.perkText}>
            <Text style={[styles.perkTitle, { color: c.text }]}>Runner fueling</Text>
            <Text style={[styles.perkBody, { color: c.muted }]}>
              Daily calorie and macro targets that move with your training, with your runs filled
              in from Apple Health.
            </Text>
          </View>
        </View>
      </View>

      <PremiumOffer
        visible={visible}
        premium={premium}
        managementUrl={managementUrl}
        onChanged={onChanged}
        onEntitled={onClose}
      />

      <VersionLine />
    </Sheet>
  );
}

/**
 * Which version and update is running. Holding it for two seconds switches this
 * phone onto the test channel, for trying an update before everyone gets it.
 */
function VersionLine() {
  const { c } = useTheme();
  const test = useTestChannel();
  const label = versionLabel();
  if (!label) return null;
  return (
    <Pressable
      onLongPress={() => {
        void test.toggle().then(() =>
          Alert.alert(
            test.on ? 'Test updates off' : 'Test updates on',
            test.on
              ? 'This phone gets the same updates as everyone again.'
              : 'This phone now gets test updates. Close and reopen the app to load the newest one.',
          ),
        );
      }}
      delayLongPress={2000}
    >
      <Text style={[styles.version, { color: c.faint }]}>
        Version {label}
        {test.on ? ' · test' : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  version: { fontSize: 11, fontWeight: '500', textAlign: 'center', marginTop: 14 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: 4, paddingHorizontal: 4 },
  headline: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, marginTop: 4, paddingHorizontal: 4 },
  card: {
    marginTop: 14,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  perk: { flexDirection: 'row', gap: 12 },
  perkGap: { marginTop: 16 },
  perkIcon: { marginTop: 1 },
  perkText: { flex: 1 },
  perkTitle: { fontSize: 15, fontWeight: '700' },
  perkBody: { fontSize: 13, fontWeight: '500', lineHeight: 18, marginTop: 3 },
});
