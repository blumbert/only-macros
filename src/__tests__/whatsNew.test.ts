import { describe, expect, it } from '@jest/globals';

import { WHATS_NEW_VERSION, whatsNewDue } from '../whatsNew';

const LOGGED = '{"2026-10-01":[{"id":"a","at":1,"c":10,"p":5,"f":2}]}';

describe('whatsNewDue', () => {
  it('skips a new download', () => {
    expect(whatsNewDue(null, [null, null, null, null])).toBe(false);
    expect(whatsNewDue(null, ['{}', '{"profile":null,"weeks":{}}', '[]', '[]'])).toBe(false);
  });

  it('shows to someone who used the app before', () => {
    expect(whatsNewDue(null, [LOGGED, null, null, null])).toBe(true);
    expect(whatsNewDue('1.0.11', [null, null, null, null])).toBe(true);
    expect(whatsNewDue('1.0.12', [null, null, null, null])).toBe(true);
  });

  it('shows once per version', () => {
    expect(whatsNewDue(WHATS_NEW_VERSION, [LOGGED, null, null, null])).toBe(false);
    expect(whatsNewDue('all', [LOGGED, null, null, null])).toBe(false);
  });
});
