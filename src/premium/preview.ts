import { Platform } from 'react-native';

/**
 * Local web preview only: `?premium=1` on the dev server's URL unlocks
 * Premium so its pages can be looked at, and screenshotted for the App Store,
 * without a subscription. Smart Search then answers with the built-in example
 * instead of calling the server, so nothing is spent. `__DEV__` is false in
 * every store build, so none of this can reach real users.
 */
export const previewUnlocked =
  __DEV__ &&
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('premium') === '1';
