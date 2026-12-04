import { joinList, t } from '../i18n';

/** A licensed music track, credited in Settings and in CREDITS.md. */
export interface MusicCredit {
  title: string;
  author: string;
  license: string;
  url: string;
}

const BUZZY_BITS = 'https://www.dylanntaylor.com/library/p/buzzy-bits';
const STANDARD = 'Dylann Taylor Standard License';

/** Every bundled track in `src/assets/music/`; keep in step with CREDITS.md. */
export const MUSIC_CREDITS: readonly MusicCredit[] = [
  { title: 'Golden Grove', author: 'Dylann Taylor', license: STANDARD, url: `${BUZZY_BITS}#golden-grove` },
  { title: 'Bloom', author: 'Dylann Taylor', license: STANDARD, url: `${BUZZY_BITS}#bloom` },
  { title: 'Pixel Pollen', author: 'Dylann Taylor', license: STANDARD, url: `${BUZZY_BITS}#pixel-pollen` },
  { title: 'Hive and Seek', author: 'Dylann Taylor', license: STANDARD, url: `${BUZZY_BITS}#hive-and-seek` },
  { title: 'Sunny Sprites', author: 'Dylann Taylor', license: STANDARD, url: `${BUZZY_BITS}#sunny-sprites` },
  { title: 'Low Key Buzzing', author: 'Dylann Taylor', license: STANDARD, url: `${BUZZY_BITS}#low-key-buzzing` },
];

/** One line per author, e.g. "Music by Dylann Taylor: Golden Grove, Bloom." */
export function creditLines(credits: readonly MusicCredit[]): string[] {
  const byAuthor = new Map<string, string[]>();
  for (const c of credits) byAuthor.set(c.author, [...(byAuthor.get(c.author) ?? []), c.title]);
  return [...byAuthor].map(([author, titles]) => t('settings.musicBy', { author, titles: joinList(titles) }));
}
