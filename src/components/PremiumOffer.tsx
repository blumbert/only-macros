import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { MANAGE_SUBSCRIPTIONS_URL, PRIVACY_URL, TERMS_URL } from '../links';
import { getPlans, purchase, restore, type Plan, type PurchaseResult } from '../premium/purchases';
import { lift, NUMBERS, primary, RADIUS, SIZE, SPACE, TEXT, useTheme } from '../theme';

type Props = {
  /** Plans are fetched again each time the page holding this opens. */
  visible: boolean;
  premium: boolean;
  managementUrl: string | null;
  /** Re-read the subscription after a purchase or restore. */
  onChanged: () => void;
  /** After a purchase or restore that unlocked Premium, before the welcome note. */
  onEntitled?: () => void;
};

/**
 * Where Premium is bought, on the Premium page and the locked Smart Search
 * page alike. Carries everything Apple requires on an auto-renewing
 * subscription screen (Guideline 3.1.2): the plan, its length and price per
 * period, an auto-renew statement, working Terms and Privacy links, and
 * Restore Purchases. Prices come from the store, localised per country; none
 * is ever written here.
 */
export function PremiumOffer({ visible, premium, managementUrl, onChanged, onEntitled }: Props) {
  const { c, isDark } = useTheme();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Keyed on `visible` rather than the Modal's onShow, which react-native-web
  // doesn't reliably fire.
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    setLoading(true);
    setLoadError(null);
    void getPlans().then(({ plans: list, error }) => {
      if (!alive) return;
      setLoading(false);
      setLoadError(error ?? null);
      setPlans(list);
      setSelected(list.find((p) => p.recommended)?.id ?? list[list.length - 1]?.id ?? null);
    });
    return () => {
      alive = false;
    };
  }, [visible]);

  const finish = (result: PurchaseResult, restoring: boolean) => {
    setBusy(false);
    if (result.ok) {
      onChanged();
      if (result.entitled) {
        onEntitled?.();
        Alert.alert('Welcome to Premium', 'Everything’s unlocked.');
      } else {
        Alert.alert(
          restoring ? 'Nothing to restore' : 'Not active',
          restoring
            ? 'No subscription on this Apple ID.'
            : 'That purchase didn’t start a subscription.',
        );
      }
      return;
    }
    if (result.cancelled) return;
    Alert.alert(restoring ? 'Couldn’t restore' : 'Purchase failed', result.message);
  };

  const buy = primary(c, !busy && !!selected);

  return (
    <>
      {premium ? (
        <Pressable
          onPress={() => void Linking.openURL(managementUrl ?? MANAGE_SUBSCRIPTIONS_URL)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.secondary,
            lift(isDark),
            { opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Text style={[styles.secondaryLabel, { color: c.text }]}>Manage subscription</Text>
        </Pressable>
      ) : (
        <>
          {plans.length ? (
            <View style={styles.plans}>
              {plans.map((p) => {
                const active = p.id === selected;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setSelected(p.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    style={[styles.plan, lift(isDark)]}
                  >
                    {/* The ring sits over the edge, so picking a plan moves nothing. */}
                    {active ? (
                      <View pointerEvents="none" style={[styles.planRing, { borderColor: c.text }]} />
                    ) : null}
                    <View
                      style={[
                        styles.radio,
                        active
                          ? { backgroundColor: c.text, borderColor: c.text }
                          : { borderColor: c.faint },
                      ]}
                    >
                      {active ? <Ionicons name="checkmark" size={14} color={c.bg} /> : null}
                    </View>
                    <View style={styles.planText}>
                      <Text style={[styles.planTitle, { color: c.text }]}>{p.title}</Text>
                      {p.period ? (
                        <Text style={[styles.planPeriod, { color: c.muted }]}>
                          <Text style={styles.number}>{p.priceString}</Text> per {p.period}, renews automatically
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.planPriceCol}>
                      <Text style={[styles.planPrice, { color: c.text }]}>{p.priceString}</Text>
                      {p.period && p.period !== 'month' && p.period !== 'week' && p.perMonthString ? (
                        <Text style={[styles.planPerMonth, { color: c.muted }]}>
                          {p.perMonthString}/mo
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : loading ? (
            <ActivityIndicator color={c.muted} style={styles.spinner} />
          ) : (
            <Text style={[styles.unavailable, { color: c.muted }]}>
              Premium isn&apos;t available to buy right now.
              {__DEV__ && loadError ? `\n${loadError}` : ''}
            </Text>
          )}

          <Pressable
            onPress={() => {
              if (!selected) return;
              setBusy(true);
              void purchase(selected).then((r) => finish(r, false));
            }}
            disabled={busy || !selected}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: buy.fill, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.primaryLabel, { color: buy.ink }]}>
              {busy ? 'Please wait…' : 'Subscribe'}
            </Text>
          </Pressable>
        </>
      )}

      <Pressable
        onPress={() => {
          setBusy(true);
          void restore().then((r) => finish(r, true));
        }}
        disabled={busy}
        hitSlop={10}
        accessibilityRole="button"
        style={styles.restore}
      >
        <Text style={[styles.restoreLabel, { color: c.muted }]}>Restore purchases</Text>
      </Pressable>

      <Text style={[styles.legal, { color: c.muted }]}>
        Payment is charged to your Apple ID when you confirm. The subscription renews
        automatically at the same price and length unless it&apos;s cancelled at least 24 hours
        before the end of the current period. Manage or cancel it any time in your Apple ID&apos;s
        subscription settings.
      </Text>
      <View style={styles.links}>
        <Text
          onPress={() => void Linking.openURL(TERMS_URL)}
          accessibilityRole="link"
          style={[styles.link, { color: c.muted }]}
        >
          Terms of Use
        </Text>
        <Text style={[styles.dot, { color: c.muted }]}>·</Text>
        <Text
          onPress={() => void Linking.openURL(PRIVACY_URL)}
          accessibilityRole="link"
          style={[styles.link, { color: c.muted }]}
        >
          Privacy Policy
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  plans: { marginTop: SPACE.cards, gap: SPACE.cards },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.button,
    paddingHorizontal: SPACE.cardX,
    paddingVertical: SPACE.cardY,
    gap: 12,
  },
  planRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: RADIUS.button,
    borderWidth: 1.5,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planText: { flex: 1 },
  planTitle: TEXT.row,
  planPeriod: { ...TEXT.hint, marginTop: 2 },
  // From the top, so the price stays level with the plan's name when the line under it wraps.
  planPriceCol: { alignSelf: 'flex-start', alignItems: 'flex-end' },
  number: { fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  planPrice: { fontSize: 17, fontWeight: '600', lineHeight: 20, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  planPerMonth: { ...TEXT.hint, marginTop: 2, fontVariant: ['tabular-nums'], fontFamily: NUMBERS },
  spinner: { marginTop: 24, marginBottom: 12 },
  unavailable: { ...TEXT.hint, marginTop: 16, marginBottom: 4, textAlign: 'center' },
  primary: { marginTop: SPACE.cards, height: SIZE.button, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
  primaryLabel: TEXT.button,
  secondary: {
    marginTop: SPACE.cards,
    height: SIZE.button,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: TEXT.button,
  restore: { alignSelf: 'center', marginTop: 14, padding: 6 },
  restoreLabel: TEXT.link,
  legal: { ...TEXT.fine, textAlign: 'center', marginTop: 12, paddingHorizontal: 16 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  // The room above and below is part of the link, so it's easy to tap.
  link: { ...TEXT.hint, paddingVertical: 12, textDecorationLine: 'underline' },
  dot: { ...TEXT.hint, paddingVertical: 12 },
});
