// The pattern used to find a word the person typed: every character literal, capitals ignored.
import { describe, it, expect } from 'vitest';
import { patternFor } from '../src/pdf/words';

describe('patternFor', () => {
  it('takes every character as itself, including ones that mean something in a pattern', () => {
    for (const w of ['Smith-Jones', 'a.b', '(01234) 567', 'c:\\d', 'x/y', '[draft]', '£1,000+', 'what?', 'a|b', '^$']) {
      const re = patternFor(w);
      expect(re.test(`before ${w} after`), w).toBe(true);
      re.lastIndex = 0;
    }
  });

  it('ignores capitals and lets a space match any run of white space', () => {
    expect(patternFor('jane smith').test('JANE\n  Smith')).toBe(true);
  });

  it('does not treat a dot as any character', () => {
    expect(patternFor('a.b').test('axb')).toBe(false);
  });
});
