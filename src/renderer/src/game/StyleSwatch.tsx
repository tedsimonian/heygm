import type { GamePalette, GameStyle } from "@shared/game/answers";

/** The four colors of each palette: far, near, ground, light. */
// i18n-exempt: colors
export const PALETTE_COLORS: Record<GamePalette, readonly [string, string, string, string]> = {
  dusk: ["#2a2f6b", "#7a4a83", "#1a2148", "#ffc65c"],
  forest: ["#8fae7a", "#3f6b4a", "#1f3a2c", "#f4e9c9"],
  candy: ["#ffd3e2", "#ff8fb1", "#58c9b0", "#ffe27a"],
  ink: ["#f3efe6", "#8c887f", "#1c1b1a", "#d8382c"],
};

/**
 * One small scene, a hill, a tree and a sun, drawn in each style, so the
 * styles are compared by eye rather than by name. Drawn here, so it needs
 * no picture-making account.
 */
export function StyleSwatch({
  style,
  palette = "dusk",
}: {
  style: GameStyle;
  palette?: GamePalette;
}) {
  const [far, near, ground, light] = PALETTE_COLORS[palette];
  return (
    <svg viewBox="0 0 160 90" className="gm-game-swatch" aria-hidden="true">
      <Scene style={style} far={far} near={near} ground={ground} light={light} />
    </svg>
  );
}

type Colors = { far: string; near: string; ground: string; light: string };

function Scene({ style, far, near, ground, light }: { style: GameStyle } & Colors) {
  const sky = <rect width="160" height="90" fill={far} />;
  switch (style) {
    case "pixel":
      return (
        <g shapeRendering="crispEdges">
          {sky}
          <path d="M116 14h16v4h4v16h-4v4h-16v-4h-4V18h4z" fill={light} />
          <path d="M0 62h24v-6h24v-6h40v6h24v6h48v28H0z" fill={near} />
          <path d="M0 76h40v-4h64v4h56v14H0z" fill={ground} />
          <path d="M52 26h8v-6h8v6h8v8h6v10h-6v6H52v-6h-6V34h6zM60 50h8v22h-8z" fill={ground} />
          <path d="M96 60h8v12h-8z" fill={light} />
        </g>
      );
    case "drawn":
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          {sky}
          <circle cx="124" cy="25" r="11" fill={light} stroke={ground} strokeWidth="1.6" />
          <path d="M-2 66q34-24 70-10t94-6v44H-2z" fill={near} stroke={ground} strokeWidth="2" />
          <path
            d="M8 82l12-9M24 85l14-11M44 85l12-10M92 84l14-11M112 85l12-10M132 84l12-9"
            stroke={ground}
            strokeWidth="1.4"
          />
          <path
            d="M62 72q3-14 1-26M63 54q-16-1-15-14 1-15 16-16 15 1 16 15 0 14-17 15"
            fill="none"
            stroke={ground}
            strokeWidth="2.6"
          />
          <path d="M53 38q6-7 14-5M55 46q8-6 18-4" fill="none" stroke={ground} strokeWidth="1.4" />
        </g>
      );
    case "shapes":
      return (
        <>
          {sky}
          <circle cx="124" cy="25" r="12" fill={light} />
          <path d="M-10 90a60 44 0 0 1 120 0z" fill={near} />
          <path d="M60 90a70 26 0 0 1 140 0z" fill={ground} />
          <path d="M64 14l19 40H45z" fill={ground} />
          <rect x="60" y="54" width="8" height="18" fill={ground} />
        </>
      );
    case "paper":
      return (
        <>
          {sky}
          <g className="gm-game-swatch-paper">
            <path d="M112 25l6-10 12-1 8 9-3 12-12 4-10-5z" fill={light} />
            <path d="M0 60l30-12 34 8 40-10 56 12v32H0z" fill={near} />
          </g>
          <g className="gm-game-swatch-paper">
            <path
              d="M44 48l8-20 14-10 14 12 4 18-14 8-6 1 2 17-9 1 0-18z"
              fill={light}
              opacity="0.55"
            />
            <path d="M0 76l44-6 50 5 66-8v23H0z" fill={ground} />
          </g>
        </>
      );
    case "lowpoly":
      return (
        <>
          {sky}
          <path d="M112 25l8-11h12l6 11-6 11h-12z" fill={light} />
          <path d="M0 64l34-20 30 18 36-16 60 20v24H0z" fill={near} />
          <path d="M34 44l30 18-26 28H0zM100 46l24 44h36V66z" fill={ground} opacity="0.35" />
          <path d="M64 12l20 30H64zM64 28l24 28H64z" fill={ground} />
          <path d="M64 12L44 42h20zM64 28L40 56h24z" fill={near} />
          <path d="M40 56h48l-24-4zM60 56h8v14h-8z" fill={ground} opacity="0.7" />
        </>
      );
    case "toon":
      return (
        <g strokeLinejoin="round">
          {sky}
          <circle cx="124" cy="25" r="12" fill={light} stroke={ground} strokeWidth="3.5" />
          <path d="M-4 66q40-26 84-8t88-4v40H-4z" fill={near} stroke={ground} strokeWidth="3.5" />
          <path d="M58 74l2-22h8l2 22z" fill={light} stroke={ground} strokeWidth="3.5" />
          <circle cx="64" cy="36" r="19" fill={near} stroke={ground} strokeWidth="3.5" />
          <path
            d="M52 32a13 13 0 0 1 11-10"
            fill="none"
            stroke={light}
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      );
    case "clay":
      return (
        <>
          <Round id="clay-near" color={near} light={light} />
          <Round id="clay-light" color={light} light="#ffffff" />
          <Round id="clay-ground" color={ground} light={near} />
          {sky}
          <circle cx="124" cy="26" r="13" fill="url(#clay-light)" />
          <ellipse cx="50" cy="88" rx="76" ry="30" fill="url(#clay-near)" />
          <ellipse cx="134" cy="92" rx="52" ry="22" fill="url(#clay-ground)" />
          <rect x="59" y="44" width="11" height="28" rx="5.5" fill="url(#clay-ground)" />
          <circle cx="55" cy="38" r="13" fill="url(#clay-ground)" />
          <circle cx="74" cy="38" r="12" fill="url(#clay-ground)" />
          <circle cx="64" cy="26" r="13" fill="url(#clay-ground)" />
        </>
      );
    case "realistic":
      return (
        <>
          <defs>
            <linearGradient id="real-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={far} />
              <stop offset="1" stopColor={light} />
            </linearGradient>
            <radialGradient id="real-sun">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.3" stopColor={light} />
              <stop offset="1" stopColor={light} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="real-hill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={near} />
              <stop offset="1" stopColor={ground} />
            </linearGradient>
          </defs>
          <rect width="160" height="90" fill="url(#real-sky)" />
          <circle cx="122" cy="40" r="30" fill="url(#real-sun)" />
          <path
            d="M0 58l18-9 13 5 20-16 17 13 19-8 21 14 18-6 34 9v30H0z"
            fill={near}
            opacity="0.55"
          />
          <path d="M0 72q46-16 88-4t72-6v28H0z" fill="url(#real-hill)" />
          <path d="M62 72q3-14 1-24l-9-8 8 4 1-14 3 14 9-7-8 11q0 10 3 24z" fill={ground} />
          <path
            d="M44 38q-4-9 6-12 3-10 14-7 10-5 15 5 9 5 3 13-5 7-13 4-6 5-12 0-8 4-13-3z"
            fill={ground}
            opacity="0.92"
          />
        </>
      );
  }
}

function Round({ id, color, light }: { id: string; color: string; light: string }) {
  return (
    <defs>
      <radialGradient id={id} cx="0.35" cy="0.28" r="0.8">
        <stop offset="0" stopColor={light} stopOpacity="0.9" />
        <stop offset="0.35" stopColor={color} />
        <stop offset="1" stopColor={color} />
      </radialGradient>
    </defs>
  );
}

export function PaletteSwatch({ palette }: { palette: GamePalette }) {
  return (
    <span className="gm-game-palette" aria-hidden="true">
      {PALETTE_COLORS[palette].map((color) => (
        <span key={color} style={{ background: color }} />
      ))}
    </span>
  );
}
