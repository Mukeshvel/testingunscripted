import React from 'react';
import { Clock, Droplets, Moon, Sun, Sunrise, Sunset, Utensils } from 'lucide-react';
import { PILL_COLOR_META } from '../data/demoData';
import type { MealContext, PillColor, PillShape, TimeSlot } from '../types/dosebridge';

interface PillGraphicProps {
  shape: PillShape;
  color: PillColor;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_PX: Record<NonNullable<PillGraphicProps['size']>, number> = {
  sm: 28,
  md: 42,
  lg: 68,
  xl: 92,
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
    </svg>
  );
};

export const DoseQuantityVisual: React.FC<{
  shape: PillShape;
  color: PillColor;
  quantity: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}> = ({ shape, color, quantity, size = 'lg' }) => {
  const displayCount = Math.min(Math.max(quantity, 1), 4);
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap">
      {Array.from({ length: displayCount }).map((_, idx) => (
        <PillGraphic key={idx} shape={shape} color={color} size={size} />
      ))}
      {quantity > 4 && (
        <span className="text-lg font-bold tabular-nums text-[var(--ink-primary)] ml-1">
          x{quantity}
        </span>
      )}
    </div>
  );
};

export const TimeSlotVisual: React.FC<{
  slot: TimeSlot;
  size?: 'sm' | 'lg';
}> = ({ slot, size = 'sm' }) => {
  const iconCls = size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';
  const boxCls =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl flex items-center justify-center shrink-0'
      : 'w-9 h-9 rounded-xl flex items-center justify-center shrink-0';

  if (slot === 'morning') {
    return (
      <div className={`${boxCls} bg-amber-100 text-amber-800 border border-amber-300`}>
        <Sunrise className={iconCls} aria-hidden="true" />
      </div>
    );
  }
  if (slot === 'midday') {
    return (
      <div className={`${boxCls} bg-sky-100 text-sky-800 border border-sky-300`}>
        <Sun className={iconCls} aria-hidden="true" />
      </div>
    );
  }
  if (slot === 'evening') {
    return (
      <div className={`${boxCls} bg-orange-100 text-orange-800 border border-orange-300`}>
        <Sunset className={iconCls} aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className={`${boxCls} bg-indigo-100 text-indigo-900 border border-indigo-300`}>
      <Moon className={iconCls} aria-hidden="true" />
    </div>
  );
};

export const MealContextVisual: React.FC<{
  mealContext: MealContext;
  size?: 'sm' | 'lg';
}> = ({ mealContext, size = 'sm' }) => {
  const iconCls = size === 'lg' ? 'w-7 h-7' : 'w-4 h-4';
  const boxCls =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl flex items-center justify-center shrink-0'
      : 'w-8 h-8 rounded-lg flex items-center justify-center shrink-0';

  if (mealContext === 'with_food') {
    return (
      <div className={`${boxCls} bg-emerald-100 text-emerald-900 border border-emerald-300`}>
        <Utensils className={iconCls} aria-hidden="true" />
      </div>
    );
  }
  if (mealContext === 'before_meal') {
    return (
      <div className={`${boxCls} bg-amber-100 text-amber-900 border border-amber-300`}>
        <Clock className={iconCls} aria-hidden="true" />
      </div>
    );
  }
  if (mealContext === 'with_water') {
    return (
      <div className={`${boxCls} bg-cyan-100 text-cyan-900 border border-cyan-300`}>
        <Droplets className={iconCls} aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className={`${boxCls} bg-slate-100 text-slate-800 border border-slate-300`}>
      <Clock className={iconCls} aria-hidden="true" />
    </div>
  );
};
