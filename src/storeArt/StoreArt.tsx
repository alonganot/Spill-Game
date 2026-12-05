import type { CSSProperties, ReactNode } from 'react';
import type { Color } from '../engine';
import { ENEMY_SPRITES, HERO_SPRITES, TITLE_SPRITE } from '../data/sprites';
import { PaintDrop } from '../ui/PaintDrop';
import { PixelDie } from '../ui/PixelDie';
import { PixelSprite } from '../ui/PixelSprite';
import type { Capsule } from './capsules';

/** Fighters and the logo are 22- and 27-pixel grids; `p` is the CSS px per grid pixel. */
const FIGHTER = 22;
const LOGO_WIDTH = 27;

type EnemyId = keyof typeof ENEMY_SPRITES;
type HeroId = keyof typeof HERO_SPRITES;

/** Absolutely placed, with its bottom-center at (x%, y%) of the capsule. */
function At({ x, y, children, z = 1 }: { x: number; y: number; children: ReactNode; z?: number }) {
  return (
    <div className="art-at" style={{ left: `${x}%`, top: `${y}%`, zIndex: z }}>
      {children}
    </div>
  );
}

/** Absolutely placed, with its top-center at x% and `top` px from the capsule's top (logos keep a margin). */
function Top({ x, top, children }: { x: number; top: number; children: ReactNode }) {
  return (
    <div className="art-top" style={{ left: `${x}%`, top, zIndex: 3 }}>
      {children}
    </div>
  );
}

function Hero({ id, p }: { id: HeroId; p: number }) {
  return (
    <div className="art-fighter">
      <PixelSprite sprite={HERO_SPRITES[id]} frame="idle" size={FIGHTER * p} label="" />
      <span className="art-shadow" style={{ '--p': `${p}px` } as CSSProperties} />
    </div>
  );
}

function Enemy({ id, p }: { id: EnemyId; p: number }) {
  return (
    <div className="art-fighter">
      <PixelSprite sprite={ENEMY_SPRITES[id]} frame="idle" size={FIGHTER * p} label="" />
      <span className="art-shadow" style={{ '--p': `${p}px` } as CSSProperties} />
    </div>
  );
}

function Logo({ p }: { p: number }) {
  return (
    <div className="art-logo" style={{ '--p': `${p}px` } as CSSProperties}>
      <PixelSprite sprite={TITLE_SPRITE} frame="logo" size={LOGO_WIDTH * p} label="Spill" />
    </div>
  );
}

/** A paint drop floating in the sky, with its glow. */
function Drop({ color, p }: { color: Color; p: number }) {
  return (
    <div className="art-drop" style={{ '--glow': `var(--${color === 'gold' ? 'paint-gold' : color})` } as CSSProperties}>
      <PaintDrop color={color} size={12 * p} />
    </div>
  );
}

function Die({ color, p, tilt = 0 }: { color: Color; p: number; tilt?: number }) {
  return (
    <div className="art-die" style={{ transform: `rotate(${tilt}deg)` }}>
      <PixelDie color={color} size={16 * p} />
    </div>
  );
}

/** The galaxy, a few stars, and (unless `floor` is false) the stone floor in perspective. */
function Backdrop({ floor = true, dim = false }: { floor?: boolean; dim?: boolean }) {
  return (
    <>
      <div className={dim ? 'art-sky art-sky-dim' : 'art-sky'} />
      {[
        [8, 14],
        [23, 34],
        [41, 9],
        [58, 26],
        [74, 12],
        [90, 30],
      ].map(([x, y]) => (
        <span key={`${x}-${y}`} className="art-star" style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
      {floor && <div className="art-floor" />}
      <div className="art-vignette" />
    </>
  );
}

/** Header and main capsules: the logo over a hero squaring up to three enemies. */
function Wide({ width, height }: { width: number; height: number }) {
  const p = Math.max(2, Math.floor(width / 130));
  const logo = Math.max(4, Math.floor(width / 72));
  return (
    <>
      <Backdrop />
      <Top x={50} top={Math.round(height * 0.08)}>
        <Logo p={logo} />
      </Top>
      <At x={21} y={92} z={2}>
        <Hero id="apprentice" p={p} />
      </At>
      <At x={60} y={90} z={2}>
        <Enemy id="puddleSlime" p={p - 1} />
      </At>
      <At x={78} y={93} z={2}>
        <Enemy id="theBlot" p={p + 1} />
      </At>
      <At x={93} y={88} z={2}>
        <Enemy id="inkBlob" p={p - 2} />
      </At>
      <At x={9} y={36}>
        <Drop color="red" p={Math.max(2, p - 3)} />
      </At>
      <At x={88} y={26}>
        <Drop color="blue" p={Math.max(2, p - 3)} />
      </At>
      <At x={36} y={62}>
        <Drop color="purple" p={Math.max(2, p - 4)} />
      </At>
      <At x={80} y={50}>
        <Die color="green" p={Math.max(2, p - 4)} tilt={-12} />
      </At>
      <At x={14} y={60}>
        <Die color="red" p={Math.max(2, p - 4)} tilt={10} />
      </At>
    </>
  );
}

/** The small capsule (462×174): the logo as large as it reads, a hero beside it. */
function Small() {
  return (
    <>
      <Backdrop floor={false} />
      <At x={40} y={78} z={3}>
        <Logo p={11} />
      </At>
      <At x={86} y={92} z={2}>
        <Hero id="apprentice" p={6} />
      </At>
    </>
  );
}

/** Vertical and library capsules: the logo on top, the hero and the boss below. */
function Tall({ width, height }: { width: number; height: number }) {
  const p = Math.max(4, Math.floor(width / 70));
  const logo = Math.floor((width * 0.76) / LOGO_WIDTH);
  return (
    <>
      <Backdrop />
      <Top x={50} top={Math.round(height * 0.07)}>
        <Logo p={logo} />
      </Top>
      <At x={28} y={93} z={2}>
        <Hero id="apprentice" p={p} />
      </At>
      <At x={73} y={91} z={2}>
        <Enemy id="theBlot" p={p + 1} />
      </At>
      <At x={14} y={50}>
        <Drop color="red" p={Math.max(3, p - 4)} />
      </At>
      <At x={84} y={46}>
        <Drop color="blue" p={Math.max(3, p - 4)} />
      </At>
      <At x={50} y={58}>
        <Die color="purple" p={Math.max(3, p - 5)} tilt={-8} />
      </At>
    </>
  );
}

/** The library hero (3840×1240): no logo or text (Steam lays the logo over it), a wide battle. */
function LibraryHero() {
  const p = 16;
  const party: HeroId[] = ['warrior', 'apprentice', 'healer'];
  const foes: EnemyId[] = ['puddleSlime', 'theBlot', 'smearKnight', 'inkBlob'];
  return (
    <>
      <Backdrop />
      {party.map((id, i) => (
        <At key={id} x={30 + i * 9} y={[90, 94, 89][i]!} z={2}>
          <Hero id={id} p={i === 1 ? p + 2 : p} />
        </At>
      ))}
      {foes.map((id, i) => (
        <At key={id} x={62 + i * 9} y={[90, 95, 91, 88][i]!} z={2}>
          <Enemy id={id} p={i === 1 ? p + 4 : p} />
        </At>
      ))}
      {(['red', 'blue', 'green', 'purple', 'white', 'gold'] as Color[]).map((color, i) => (
        <At key={color} x={34 + i * 8} y={[30, 18, 34, 22, 36, 26][i]!}>
          <Drop color={color} p={8} />
        </At>
      ))}
    </>
  );
}

/** The library logo: the logo alone, on transparency. */
function LibraryLogo({ width }: { width: number }) {
  return (
    <At x={50} y={78} z={3}>
      <Logo p={Math.floor((width * 0.9) / LOGO_WIDTH)} />
    </At>
  );
}

/** The store page's background: Steam darkens and blurs it, so it stays quiet and has no logo. */
function PageBackground() {
  return <Backdrop dim />;
}

export function StoreArt({ capsule }: { capsule: Capsule }) {
  const { width, height, layout, transparent } = capsule;
  const content = {
    wide: <Wide width={width} height={height} />,
    small: <Small />,
    tall: <Tall width={width} height={height} />,
    libraryHero: <LibraryHero />,
    logo: <LibraryLogo width={width} />,
    background: <PageBackground />,
  }[layout];
  return (
    <div
      className={transparent ? 'art art-transparent' : 'art'}
      style={{ width, height }}
      data-capsule={capsule.id}
    >
      {content}
    </div>
  );
}
