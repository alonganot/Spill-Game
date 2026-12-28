import { afterAll, describe, expect, it } from 'vitest';
import { PET_ORDER, PETS } from '../data/pets';
import { LOCALES, setLocale } from '../i18n';
import { errorMessage } from './RunScreen';
import { petCost, petDescription, petKindName, petName } from './names';

/** A `{param}` left unfilled, other than the coin mark that `coinText` draws. */
const UNFILLED = /\{(?!coin\})[^}]+\}/;

describe('pet text', () => {
  afterAll(() => setLocale('en'));

  it.each(LOCALES.map((l) => l.id))('fills every number of every pet in %s', async (locale) => {
    await setLocale(locale);
    for (const id of PET_ORDER) {
      for (const text of [petName(id), petKindName(PETS[id].kind), petDescription(id), petCost(id)]) {
        expect(text, `${locale} ${id}`).not.toMatch(UNFILLED);
        expect(text, `${locale} ${id}`).not.toMatch(/^pet/);
      }
    }
  });

  it('shows the data numbers in English', async () => {
    await setLocale('en');
    expect(petDescription('hum')).toBe('After you spend 1 drop of its favorite color, your next spell with a number to multiply is ×2.');
    expect(petCost('prism_beetle')).toBe('Your Color pool holds 2 fewer drops.');
    expect(petCost('scrape')).toBe('Arming it eats 1 random drop from your pool.');
  });

  it("gives the pets' battle errors their own message", async () => {
    await setLocale('en');
    expect(errorMessage('not_guardable')).toBe('Your pet can only guard against an Attack, Poison, Burn, or Stain.');
    expect(errorMessage('pet_unavailable')).toBe("Your pet can't do that right now.");
  });

  it('gives Hush on an enemy about to Stain its own message (Issue #47)', async () => {
    await setLocale('en');
    expect(errorMessage('silence_stain')).toBe("That enemy is about to Stain, and Stain can't be Silenced.");
    expect(errorMessage('silence_immune')).toBe('That enemy is immune to Silence until it acts.');
  });
});
