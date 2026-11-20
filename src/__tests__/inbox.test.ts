import { describe, expect, it } from '@jest/globals';
import { createHash, randomBytes } from 'crypto';

import { fromDayKey } from '../date';
import { inboxToLog, isOwner, parseInbox } from '../inbox';
import { sha256Hex } from '../sha256';

const nodeSha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

describe('sha256Hex', () => {
  it('matches the published test vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it("matches Node's at every length across the padding boundaries", () => {
    for (let n = 0; n < 200; n++) {
      const s = randomBytes(n).toString('base64').slice(0, n);
      expect(sha256Hex(s)).toBe(nodeSha(s));
    }
  });

  it('hashes RevenueCat-shaped ids and non-ASCII text the same as Node', () => {
    const id = `$RCAnonymousID:${randomBytes(16).toString('hex')}`;
    expect(sha256Hex(id)).toBe(nodeSha(id));
    expect(sha256Hex('café ☕ 🍌')).toBe(nodeSha('café ☕ 🍌'));
  });
});

describe('isOwner', () => {
  it('is false for any other id, and for none', () => {
    expect(isOwner(`$RCAnonymousID:${randomBytes(16).toString('hex')}`)).toBe(false);
    expect(isOwner('')).toBe(false);
    expect(isOwner(null)).toBe(false);
    expect(isOwner(undefined)).toBe(false);
  });
});

describe('parseInbox', () => {
  const good = { id: 'inbox-abc123-1f2e3d4c', day: '2026-11-20', at: 1, c: 95, p: 52, f: 38, name: 'Chipotle bowl' };

  it('keeps well-formed entries', () => {
    expect(parseInbox({ entries: [good] })).toEqual([good]);
  });

  it('drops anything malformed rather than failing', () => {
    const entries = [
      { ...good, id: 'BAD ID' },
      { ...good, day: 'today' },
      { ...good, c: -1 },
      { ...good, p: Number.NaN },
      { ...good, f: '38' },
      { ...good, c: 0, p: 0, f: 0 },
      { ...good, c: 5000 },
      null,
      'x',
    ];
    expect(parseInbox({ entries })).toEqual([]);
    expect(parseInbox(null)).toEqual([]);
    expect(parseInbox({ entries: 'nope' })).toEqual([]);
  });

  it('trims and caps the name, and leaves out an empty one', () => {
    const [long] = parseInbox({ entries: [{ ...good, name: `  ${'x'.repeat(100)}  ` }] });
    expect(long.name).toHaveLength(60);
    const [blank] = parseInbox({ entries: [{ ...good, name: '   ' }] });
    expect(blank).not.toHaveProperty('name');
  });
});

describe('inboxToLog', () => {
  const day = '2026-11-20';
  const start = fromDayKey(day).getTime();

  it('files each entry under its day with the id it arrived with', () => {
    const log = inboxToLog([
      { id: 'inbox-aaaaaaaa', day, at: start + 3_600_000, c: 10, p: 20, f: 5, name: 'Eggs' },
      { id: 'inbox-bbbbbbbb', day: '2026-11-19', c: 30, p: 0, f: 0 },
    ]);
    expect(log[day]).toEqual([{ id: 'inbox-aaaaaaaa', at: start + 3_600_000, c: 10, p: 20, f: 5, name: 'Eggs' }]);
    expect(log['2026-11-19'][0].id).toBe('inbox-bbbbbbbb');
  });

  it('uses local noon when the send time is missing or on another day', () => {
    const noon = start + 12 * 3_600_000;
    const log = inboxToLog([
      { id: 'inbox-cccccccc', day, c: 1, p: 1, f: 1 },
      { id: 'inbox-dddddddd', day, at: start - 1, c: 1, p: 1, f: 1 },
    ]);
    expect(log[day].map((e) => e.at)).toEqual([noon, noon]);
  });

  it('orders a day by time', () => {
    const log = inboxToLog([
      { id: 'inbox-late0000', day, at: start + 20 * 3_600_000, c: 1, p: 0, f: 0 },
      { id: 'inbox-early000', day, at: start + 8 * 3_600_000, c: 1, p: 0, f: 0 },
    ]);
    expect(log[day].map((e) => e.id)).toEqual(['inbox-early000', 'inbox-late0000']);
  });
});
