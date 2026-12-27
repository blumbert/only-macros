import { describe, expect, it } from '@jest/globals';

import { firstOpened } from '../premium/grandfather';
import { newsFor, WHATS_NEW_VERSION } from '../whatsNew';

const LOGGED = '{"2026-10-01":[{"id":"a","at":1,"c":10,"p":5,"f":2}]}';
const NONE = [null, null, null, null];
const USED = [LOGGED, null, null, null];
/** First opened well before any of it. */
const BEFORE = Date.UTC(2026, 10, 1);

describe('newsFor', () => {
  it('skips a new download', () => {
    expect(newsFor(null, null, NONE)).toEqual([]);
    expect(newsFor(null, null, ['{}', '{"profile":null,"weeks":{}}', '[]', '[]'])).toEqual([]);
  });

  it('skips a new download that saw the older popup the store version starts with', () => {
    expect(newsFor('1.0.12', Date.UTC(2026, 11, 28), USED)).toEqual([]);
  });

  it('shows all of it to someone who used the app before', () => {
    expect(newsFor(null, BEFORE, USED)).toEqual(['days', 'several', 'calendar']);
    expect(newsFor(null, 0, USED)).toEqual(['days', 'several', 'calendar']);
    expect(newsFor('1.0.11', BEFORE, NONE)).toEqual(['days', 'several', 'calendar']);
    expect(newsFor('1.0.12', BEFORE, NONE)).toEqual(['days', 'several', 'calendar']);
  });

  it('shows only what came after to someone who saw the last one', () => {
    expect(newsFor('1.0.13', BEFORE, USED)).toEqual(['several', 'calendar']);
  });

  it('shows once', () => {
    expect(newsFor(WHATS_NEW_VERSION, BEFORE, USED)).toEqual([]);
    expect(newsFor('all', BEFORE, USED)).toEqual([]);
  });
});

describe('firstOpened', () => {
  it('reads when the app was first opened', () => {
    expect(firstOpened('{"grandfathered":false,"decidedAt":123}')).toBe(123);
    expect(firstOpened('{"grandfathered":true,"decidedAt":123}')).toBe(0);
    expect(firstOpened(null)).toBeNull();
    expect(firstOpened('nope')).toBeNull();
  });
});
