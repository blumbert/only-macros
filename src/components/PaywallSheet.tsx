import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { useTestChannel, versionLabel } from '../updates';
import { FeatureDetail, FeatureRow, type FeatureKey } from './PremiumFeature';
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
 * fueling free too. Each feature opens its own page on how it works, in
 * place of the list, with the plans again underneath for anyone not
 * subscribed.
 */
export function PaywallSheet({ visible, onClose, premium, managementUrl, onChanged }: Props) {
  const { c } = useTheme();
  const [detail, setDetail] = useState<FeatureKey | null>(null);

  // Opens on the list each time.
  useEffect(() => {
    if (visible) setDetail(null);
  }, [visible]);

  const offer = (
    <PremiumOffer
      visible={visible}
      premium={premium}
      managementUrl={managementUrl}
      onChanged={onChanged}
      onEntitled={onClose}
    />
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Premium"
      closeLabel="Close"
      contentKey={detail ?? 'list'}
    >
      {detail ? (
        <>
          <FeatureDetail feature={detail} onBack={() => setDetail(null)} />
          {premium ? null : offer}
        </>
      ) : (
        <>
          {premium ? (
            <Text style={[styles.headline, { color: c.text }]}>You’re on Premium</Text>
          ) : (
            <>
              <Text style={[styles.eyebrow, { color: c.muted }]}>ONLY MACROS PREMIUM</Text>
              <Text style={[styles.headline, { color: c.text }]}>Type what you ate.{'\n'}Get the macros.</Text>
            </>
          )}

          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <FeatureRow feature="search" first onPress={() => setDetail('search')} />
            <FeatureRow feature="runner" first={false} onPress={() => setDetail('runner')} />
          </View>

          {offer}

          <VersionLine />
        </>
      )}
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
    overflow: 'hidden',
  },
});
