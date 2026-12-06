import { cn } from "cn";

type StickerProps = { className?: string; fill?: string };

const stroke = { stroke: "#1c1b18", strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function Svg({ className, children, box = 100 }: { className?: string; children: React.ReactNode; box?: number }) {
  return (
    <svg viewBox={`0 0 ${box} ${box}`} aria-hidden="true" focusable="false" className={cn("sticker", className)}>
      {children}
    </svg>
  );
}

export function StarBurst({ className, fill = "var(--pop-coral)" }: StickerProps) {
  const points = Array.from({ length: 24 }, (_, i) => {
    const angle = (i * Math.PI) / 12;
    const radius = i % 2 === 0 ? 48 : 36;
    return `${50 + radius * Math.cos(angle)},${50 + radius * Math.sin(angle)}`;
  }).join(" ");
  return (
    <Svg className={className}>
      <polygon points={points} fill={fill} {...stroke} />
    </Svg>
  );
}

export function Sparkle({ className, fill = "var(--pop-yellow)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M50 6C54 34 66 46 94 50C66 54 54 66 50 94C46 66 34 54 6 50C34 46 46 34 50 6Z" fill={fill} {...stroke} />
    </Svg>
  );
}

export function Squiggle({ className, fill = "var(--pop-sky)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M8 62C20 30 32 30 40 52S60 74 72 42S88 34 94 46" fill="none" stroke="#1c1b18" strokeWidth={14} strokeLinecap="round" />
      <path d="M8 62C20 30 32 30 40 52S60 74 72 42S88 34 94 46" fill="none" stroke={fill} strokeWidth={7} strokeLinecap="round" />
    </Svg>
  );
}

export function Smiley({ className, fill = "var(--pop-yellow)" }: StickerProps) {
  return (
    <Svg className={className}>
      <circle cx="50" cy="50" r="44" fill={fill} {...stroke} />
      <circle cx="35" cy="42" r="5" fill="#1c1b18" />
      <circle cx="65" cy="42" r="5" fill="#1c1b18" />
      <path d="M28 58C36 76 64 76 72 58" fill="none" {...stroke} />
    </Svg>
  );
}

export function Bubble({ className, fill = "var(--pop-mint)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M14 16H86C92 16 94 20 94 26V60C94 66 92 70 86 70H48L28 90V70H14C8 70 6 66 6 60V26C6 20 8 16 14 16Z" fill={fill} {...stroke} />
      <path d="M24 36H76M24 52H58" fill="none" {...stroke} />
    </Svg>
  );
}

export function CvSticker({ className, fill = "var(--surface-card)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M20 6H64L84 26V94H20Z" fill={fill} {...stroke} />
      <path d="M64 6V26H84" fill="var(--pop-yellow)" {...stroke} />
      <circle cx="42" cy="38" r="9" fill="var(--pop-sky)" {...stroke} />
      <path d="M30 70C30 56 54 56 54 70" fill="var(--pop-sky)" {...stroke} />
      <path d="M62 44H76M62 54H76M30 82H72" fill="none" {...stroke} />
    </Svg>
  );
}

export function MicSticker({ className, fill = "var(--pop-pink)" }: StickerProps) {
  return (
    <Svg className={className}>
      <rect x="34" y="8" width="32" height="54" rx="16" fill={fill} {...stroke} />
      <path d="M22 50C22 78 78 78 78 50M50 76V92M36 92H64" fill="none" {...stroke} />
      <path d="M42 24H58M42 36H58" fill="none" {...stroke} />
    </Svg>
  );
}

export function CamSticker({ className, fill = "var(--pop-lilac)" }: StickerProps) {
  return (
    <Svg className={className}>
      <rect x="8" y="26" width="62" height="48" rx="10" fill={fill} {...stroke} />
      <path d="M70 44L94 30V70L70 56Z" fill="var(--pop-yellow)" {...stroke} />
      <circle cx="39" cy="50" r="12" fill="var(--surface-card)" {...stroke} />
      <circle cx="39" cy="50" r="4" fill="#1c1b18" />
    </Svg>
  );
}

export function CheckBadge({ className, fill = "var(--pop-mint)" }: StickerProps) {
  return (
    <Svg className={className}>
      <circle cx="50" cy="50" r="44" fill={fill} {...stroke} />
      <path d="M28 52L44 68L74 34" fill="none" stroke="#1c1b18" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArrowSticker({ className, fill = "var(--pop-coral)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M8 38H58V16L94 50L58 84V62H8Z" fill={fill} {...stroke} />
    </Svg>
  );
}

export function Thumb({ className, fill = "var(--pop-yellow)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M10 46H30V90H10ZM30 48L50 10C62 10 66 20 62 32L58 44H86C94 44 96 52 92 60L82 84C80 88 76 90 70 90H30Z" fill={fill} {...stroke} />
    </Svg>
  );
}

export function Trophy({ className, fill = "var(--pop-yellow)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M26 10H74V42C74 60 62 70 50 70C38 70 26 60 26 42Z" fill={fill} {...stroke} />
      <path d="M26 20H10C10 38 18 46 28 46M74 20H90C90 38 82 46 72 46" fill="none" {...stroke} />
      <path d="M50 70V82M32 90H68L64 82H36Z" fill="var(--pop-coral)" {...stroke} />
    </Svg>
  );
}

export function Eye({ className, fill = "var(--surface-card)" }: StickerProps) {
  return (
    <Svg className={className}>
      <path d="M4 50C20 22 80 22 96 50C80 78 20 78 4 50Z" fill={fill} {...stroke} />
      <circle cx="50" cy="50" r="17" fill="var(--pop-sky)" {...stroke} />
      <circle cx="50" cy="50" r="6" fill="#1c1b18" />
    </Svg>
  );
}
