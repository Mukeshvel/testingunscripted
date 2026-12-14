import React, { useEffect, useState } from 'react';
import { PILL_COLOR_META } from '../data/demoData';
import type {
  MealContext,
  PillColor,
  PillShape,
  TactileSymbol,
  TimeSlot,
} from '../types/dosebridge';

export const PackagePhoto: React.FC<{
  src?: string;
  alt: string;
  shape: PillShape;
  color: PillColor;
  className?: string;
  fallbackSize?: 'sm' | 'md' | 'lg' | 'xl';
}> = ({ src, alt, shape, color, className = 'w-full h-56 object-cover rounded-2xl', fallbackSize = 'xl' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="flex items-center justify-center w-full h-full min-h-[56px]">
        <PillGraphic shape={shape} color={color} size={fallbackSize} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface PillGraphicProps {
  shape: PillShape;
  color: PillColor;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_PX: Record<NonNullable<PillGraphicProps['size']>, number> = {
  sm: 28,
  md: 44,
  lg: 68,
  xl: 96,
};

export const PillGraphic: React.FC<PillGraphicProps> = ({
  shape,
  color,
  size = 'md',
}) => {
  const palette = PILL_COLOR_META[color];
  const px = SIZE_PX[size];

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {shape === 'round' && (
        <>
          <circle
            cx="32"
            cy="32"
            r="24"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="3"
          />
          <line
            x1="14"
            y1="32"
            x2="50"
            y2="32"
            stroke={palette.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M19 20 A16 16 0 0 1 35 14"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      )}

      {shape === 'oval' && (
        <>
          <rect
            x="8"
            y="18"
            width="48"
            height="28"
            rx="14"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="3"
          />
          <line
            x1="32"
            y1="21"
            x2="32"
            y2="43"
            stroke={palette.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.5"
          />
          <line
            x1="16"
            y1="24"
            x2="26"
            y2="24"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      )}

      {shape === 'capsule' && (
        <>
          <rect
            x="7"
            y="19"
            width="50"
            height="26"
            rx="13"
            fill={palette.secondary}
            stroke={palette.stroke}
            strokeWidth="3"
          />
          <path
            d="M20 19 H32 V45 H20 C12.82 45 7 39.18 7 32 C7 24.82 12.82 19 20 19 Z"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="3"
          />
          <line
            x1="14"
            y1="25"
            x2="26"
            y2="25"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.75"
          />
        </>
      )}

      {shape === 'diamond' && (
        <>
          <path
            d="M32 7 L56 32 L32 57 L8 32 Z"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <line
            x1="21"
            y1="32"
            x2="43"
            y2="32"
            stroke={palette.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.5"
          />
        </>
      )}

      {shape === 'dropper' && (
        <>
          <path
            d="M27 8 H37 L35 19 H29 Z"
            fill={palette.stroke}
            stroke={palette.stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect
            x="23"
            y="19"
            width="18"
            height="9"
            rx="3"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2.5"
          />
          <rect
            x="18"
            y="28"
            width="28"
            height="29"
            rx="8"
            fill={palette.secondary}
            stroke={palette.stroke}
            strokeWidth="3"
          />
          <path
            d="M32 36 C32 36 38 43 38 46.5 C38 49.8 35.3 52 32 52 C28.7 52 26 49.8 26 46.5 C26 43 32 36 32 36 Z"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  );
};

/**
 * Animated visual dosage guide with zero visible text.
 * Visually shows exact dose units pulsing sequentially into an intake tray/cup.
 */
export const AnimatedDoseGuide: React.FC<{
  shape: PillShape;
  color: PillColor;
  quantity: number;
  highlightCounting?: boolean;
}> = ({ shape, color, quantity, highlightCounting = false }) => {
  const count = Math.min(Math.max(quantity, 1), 4);
  return (
    <div
      className="flex flex-col items-center justify-center gap-3"
      aria-label={`${quantity} ${quantity === 1 ? 'dose' : 'doses'}`}
    >
      <div className="flex items-center justify-center gap-3 flex-wrap">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className={`p-2 rounded-2xl bg-[var(--surface-card)] border-2 border-[var(--border-hairline)] shadow-xs transition-transform ${
              highlightCounting ? 'animate-bounce' : 'animate-pulse'
            }`}
            style={{
              animationDelay: `${idx * 240}ms`,
              animationDuration: highlightCounting ? '1.3s' : '2.4s',
            }}
          >
            <PillGraphic shape={shape} color={color} size="lg" />
          </div>
        ))}
      </div>

      {/* Visual dot counter bar (no numbers/text) */}
      <div className="flex items-center gap-2" aria-hidden="true">
        {Array.from({ length: count }).map((_, idx) => (
          <span
            key={idx}
            className="w-4 h-4 rounded-full bg-[var(--accent-primary)] border-2 border-white shadow-xs"
          />
        ))}
      </div>
    </div>
  );
};

export const TactileSymbolBadge: React.FC<{
  symbol: TactileSymbol;
  size?: 'sm' | 'lg';
}> = ({ symbol, size = 'sm' }) => {
  if (symbol === 'none') return null;
  const dim = size === 'lg' ? 44 : 28;
  return (
    <div
      className={`${
        size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-10 h-10 rounded-xl'
      } bg-amber-100 border-2 border-amber-800 flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg width={dim} height={dim} viewBox="0 0 32 32" fill="none">
        {symbol === 'circle' && (
          <circle cx="16" cy="16" r="9" fill="#92400E" />
        )}
        {symbol === 'triangle' && (
          <path d="M16 5 L27 26 H5 Z" fill="#92400E" />
        )}
        {symbol === 'diamond' && (
          <path d="M16 4 L28 16 L16 28 L4 16 Z" fill="#92400E" />
        )}
        {symbol === 'star' && (
          <path
            d="M16 4 L19.4 11.4 L27.5 12.3 L21.5 17.8 L23.1 25.8 L16 21.8 L8.9 25.8 L10.5 17.8 L4.5 12.3 L12.6 11.4 Z"
            fill="#92400E"
          />
        )}
      </svg>
    </div>
  );
};

/**
 * Rich sun / moon illustrations with zero visible text for non-readers.
 */
export const TimeIllustration: React.FC<{
  slot: TimeSlot;
  size?: 'sm' | 'lg';
}> = ({ slot, size = 'lg' }) => {
  const px = size === 'lg' ? 76 : 44;

  if (slot === 'morning') {
    return (
      <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <rect width="80" height="80" rx="22" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.5" />
        <path d="M14 54 H66" stroke="#B45309" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M22 54 A18 18 0 0 1 58 54" fill="#F59E0B" stroke="#B45309" strokeWidth="2.5" />
        <line x1="40" y1="14" x2="40" y2="24" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="21" y1="22" x2="27" y2="29" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="59" y1="22" x2="53" y2="29" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (slot === 'midday') {
    return (
      <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <rect width="80" height="80" rx="22" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.5" />
        <circle cx="40" cy="40" r="15" fill="#FBBF24" stroke="#D97706" strokeWidth="2.5" />
        <line x1="40" y1="12" x2="40" y2="19" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="40" y1="61" x2="40" y2="68" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="12" y1="40" x2="19" y2="40" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="61" y1="40" x2="68" y2="40" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="20" y1="20" x2="25" y2="25" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="55" y1="55" x2="60" y2="60" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="60" y1="20" x2="55" y2="25" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="25" y1="55" x2="20" y2="60" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (slot === 'evening') {
    return (
      <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <rect width="80" height="80" rx="22" fill="#FFEDD5" stroke="#C2410C" strokeWidth="2.5" />
        <path d="M12 52 H68" stroke="#9A3412" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M24 52 A16 16 0 0 1 56 52" fill="#FB923C" stroke="#9A3412" strokeWidth="2.5" />
        <path d="M22 62 H58" stroke="#EA580C" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <rect width="80" height="80" rx="22" fill="#1E1B4B" stroke="#4338CA" strokeWidth="2.5" />
      <path
        d="M45 20 C34 21 26 30 26 41 C26 53 36 62 48 62 C54 62 59 59 63 55 C53 56 44 49 43 39 C42 31 46 24 45 20 Z"
        fill="#FDE68A"
      />
      <circle cx="57" cy="24" r="2.8" fill="#FDE68A" />
      <circle cx="63" cy="35" r="2" fill="#FDE68A" />
    </svg>
  );
};

/**
 * Rich meal/water illustrations with zero visible text for non-readers.
 */
export const MealIllustration: React.FC<{
  mealContext: MealContext;
  size?: 'sm' | 'lg';
}> = ({ mealContext, size = 'lg' }) => {
  const px = size === 'lg' ? 76 : 44;

  if (mealContext === 'with_food') {
    return (
      <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <rect width="80" height="80" rx="22" fill="#ECFDF5" stroke="#047857" strokeWidth="2.5" />
        <path
          d="M18 42 H62 C62 54 52 62 40 62 C28 62 18 54 18 42 Z"
          fill="#FFFFFF"
          stroke="#065F46"
          strokeWidth="3"
        />
        <path d="M28 24 C28 28 31 30 31 34" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
        <path d="M40 20 C40 25 43 28 43 34" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
        <path d="M52 24 C52 28 55 30 55 34" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (mealContext === 'with_water') {
    return (
      <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <rect width="80" height="80" rx="22" fill="#ECFEFF" stroke="#0E7490" strokeWidth="2.5" />
        <path
          d="M24 20 H56 L51 62 H29 Z"
          fill="#FFFFFF"
          stroke="#155E75"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M26 36 H54 L51 60 H29 Z" fill="#38BDF8" opacity="0.65" />
      </svg>
    );
  }

  if (mealContext === 'before_meal') {
    return (
      <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <rect width="80" height="80" rx="22" fill="#FFFBEB" stroke="#B45309" strokeWidth="2.5" />
        <circle cx="40" cy="42" r="19" fill="#FFFFFF" stroke="#92400E" strokeWidth="3" />
        <path d="M40 30 V42 L49 47" stroke="#B45309" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg width={px} height={px} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <rect width="80" height="80" rx="22" fill="#F1F5F9" stroke="#475569" strokeWidth="2.5" />
      <circle cx="40" cy="40" r="18" fill="#FFFFFF" stroke="#334155" strokeWidth="3" />
      <path d="M31 40 L37 46 L50 33" stroke="#0D6E6E" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
