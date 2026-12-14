import type {
  DoseBridgeState,
  MealContext,
  PillColor,
  PillShape,
  TimeSlot,
} from '../types/dosebridge';

export const SLOT_META: Record<
  TimeSlot,
  { label: string; defaultTime: string; spokenPeriod: string; order: number }
> = {
  morning: {
    label: 'Morning',
    defaultTime: '08:00',
    spokenPeriod: 'morning',
    order: 1,
  },
  midday: {
    label: 'Midday',
    defaultTime: '13:00',
    spokenPeriod: 'afternoon',
    order: 2,
  },
  evening: {
    label: 'Evening',
    defaultTime: '18:00',
    spokenPeriod: 'evening',
    order: 3,
  },
  bedtime: {
    label: 'Bedtime',
    defaultTime: '21:30',
    spokenPeriod: 'bedtime',
    order: 4,
  },
};

export const MEAL_META: Record<
  MealContext,
  { label: string; spokenPhrase: string; shortCue: string }
> = {
  with_food: {
    label: 'Take with food',
    spokenPhrase: 'Take this with food or right after a meal.',
    shortCue: 'With food',
  },
  before_meal: {
    label: 'Take before meal',
    spokenPhrase: 'Take this 30 minutes before eating.',
    shortCue: 'Before meal',
  },
  with_water: {
    label: 'Take with full glass of water',
    spokenPhrase: 'Swallow with a full glass of water.',
    shortCue: 'Full glass of water',
  },
  any_time: {
    label: 'Food or empty stomach',
    spokenPhrase: 'You may take this with or without food.',
    shortCue: 'With or without food',
  },
};

export const PILL_COLOR_META: Record<
  PillColor,
  { label: string; fill: string; secondary: string; stroke: string }
> = {
  white: {
    label: 'White',
    fill: '#F8FAFC',
    secondary: '#E2E8F0',
    stroke: '#64748B',
  },
  blue: {
    label: 'Soft Blue',
    fill: '#60A5FA',
    secondary: '#DBEAFE',
    stroke: '#1D4ED8',
  },
  coral: {
    label: 'Coral Red',
    fill: '#F87171',
    secondary: '#FEE2E2',
    stroke: '#B91C1C',
  },
  amber: {
    label: 'Warm Amber',
    fill: '#FBBF24',
    secondary: '#FEF3C7',
    stroke: '#B45309',
  },
  mint: {
    label: 'Sage Mint',
    fill: '#34D399',
    secondary: '#D1FAE5',
    stroke: '#047857',
  },
  lavender: {
    label: 'Lavender',
    fill: '#A78BFA',
    secondary: '#EDE9FE',
    stroke: '#6D28D9',
  },
};

export const PILL_SHAPE_META: Record<PillShape, { label: string }> = {
  round: { label: 'Round tablet' },
  oval: { label: 'Oval caplet' },
  capsule: { label: 'Two-tone capsule' },
  diamond: { label: 'Diamond tablet' },
};

export function getLocalDateString(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildSamplePrescriptionDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="480" viewBox="0 0 760 480">
  <rect width="760" height="480" fill="#F8FAFC" rx="16"/>
  <rect x="24" y="24" width="712" height="432" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2" rx="12"/>
  <rect x="24" y="24" width="712" height="72" fill="#0D6E6E" rx="12"/>
  <rect x="24" y="76" width="712" height="20" fill="#0D6E6E"/>
  <text x="48" y="67" font-family="sans-serif" font-size="24" font-weight="700" fill="#FFFFFF">OAKWOOD COMMUNITY PHARMACY</text>
  <text x="530" y="67" font-family="monospace" font-size="16" fill="#CCFBF1">RX #482910-A</text>
  <text x="48" y="138" font-family="sans-serif" font-size="15" font-weight="700" fill="#475569">PATIENT</text>
  <text x="48" y="166" font-family="sans-serif" font-size="22" font-weight="700" fill="#0F172A">Margaret Vance</text>
  <text x="48" y="220" font-family="sans-serif" font-size="30" font-weight="700" fill="#0F172A">Lisinopril 10 mg Tablets</text>
  <text x="48" y="260" font-family="sans-serif" font-size="20" fill="#1E293B">Take ONE (1) tablet by mouth every MORNING</text>
  <text x="48" y="292" font-family="sans-serif" font-size="20" fill="#1E293B">with a full glass of water.</text>
  <rect x="48" y="330" width="664" height="2" fill="#E2E8F0"/>
  <text x="48" y="368" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">APPEARANCE: Small round light-blue tablet, scored</text>
  <text x="48" y="400" font-family="sans-serif" font-size="15" fill="#475569">Prescriber: Dr. Elena Patel  ·  Qty: 30  ·  Refills: 3</text>
  <text x="48" y="430" font-family="sans-serif" font-size="13" fill="#64748B">Sample demonstration label for visual preview testing</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createDemoState(): DoseBridgeState {
  const today = getLocalDateString(0);
  const yesterday = getLocalDateString(-1);
  const twoDaysAgo = getLocalDateString(-2);

  return {
    version: 1,
    patient: {
      name: 'Margaret Vance',
      preferredLanguage: 'English (US)',
      onboardingCompleted: true,
      preferences: {
        highContrast: false,
        largeText: false,
        autoSpeakGuidance: true,
        speechSpeed: 'normal',
        hapticCues: true,
        preferredStartScreen: 'voice',
      },
    },
    medications: [
      {
        id: 'med-lisinopril',
        name: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        shape: 'round',
        color: 'blue',
        slots: ['morning'],
        mealContext: 'with_water',
        purpose: 'Blood pressure support',
        spokenGuidance:
          'Take one small blue round tablet of Lisinopril in the morning with a full glass of water.',
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
      },
      {
        id: 'med-metformin',
        name: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        shape: 'oval',
        color: 'white',
        slots: ['morning', 'evening'],
        mealContext: 'with_food',
        purpose: 'Daily blood sugar balance',
        spokenGuidance:
          'Take one white oval tablet of Metformin with breakfast and one with dinner.',
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
      },
      {
        id: 'med-vitd',
        name: 'Vitamin D3',
        strength: '1000 IU',
        quantity: 2,
        shape: 'capsule',
        color: 'amber',
        slots: ['midday'],
        mealContext: 'with_food',
        purpose: 'Bone and immune strength',
        spokenGuidance:
          'Take two amber capsules of Vitamin D3 after your midday lunch.',
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
      },
      {
        id: 'med-atorvastatin',
        name: 'Atorvastatin',
        strength: '20 mg',
        quantity: 1,
        shape: 'diamond',
        color: 'lavender',
        slots: ['bedtime'],
        mealContext: 'any_time',
        purpose: 'Cholesterol care',
        spokenGuidance:
          'Take one lavender diamond tablet of Atorvastatin at bedtime.',
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
      },
    ],
    logs: [
      {
        id: 'log-today-1',
        medicationId: 'med-lisinopril',
        medicationName: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        slot: 'morning',
        date: today,
        status: 'taken',
        recordedAt: `${today}T08:12:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-yest-1',
        medicationId: 'med-lisinopril',
        medicationName: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        slot: 'morning',
        date: yesterday,
        status: 'taken',
        recordedAt: `${yesterday}T08:05:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-yest-2',
        medicationId: 'med-metformin',
        medicationName: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        slot: 'morning',
        date: yesterday,
        status: 'taken',
        recordedAt: `${yesterday}T08:20:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-yest-3',
        medicationId: 'med-vitd',
        medicationName: 'Vitamin D3',
        strength: '1000 IU',
        quantity: 2,
        slot: 'midday',
        date: yesterday,
        status: 'taken',
        recordedAt: `${yesterday}T13:15:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-yest-4',
        medicationId: 'med-metformin',
        medicationName: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        slot: 'evening',
        date: yesterday,
        status: 'taken',
        recordedAt: `${yesterday}T18:10:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-yest-5',
        medicationId: 'med-atorvastatin',
        medicationName: 'Atorvastatin',
        strength: '20 mg',
        quantity: 1,
        slot: 'bedtime',
        date: yesterday,
        status: 'skipped',
        recordedAt: `${yesterday}T21:45:00`,
        recordedBy: 'patient',
        note: 'Fell asleep early',
      },
      {
        id: 'log-2d-1',
        medicationId: 'med-lisinopril',
        medicationName: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        slot: 'morning',
        date: twoDaysAgo,
        status: 'taken',
        recordedAt: `${twoDaysAgo}T08:02:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-2d-2',
        medicationId: 'med-metformin',
        medicationName: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        slot: 'evening',
        date: twoDaysAgo,
        status: 'taken',
        recordedAt: `${twoDaysAgo}T18:22:00`,
        recordedBy: 'caregiver',
        note: 'Confirmed during evening check-in',
      },
    ],
    contacts: [
      {
        id: 'contact-1',
        name: 'David Vance',
        relationship: 'Son & Primary Caregiver',
        phone: '+1 (555) 234-8910',
        isPrimary: true,
      },
      {
        id: 'contact-2',
        name: 'Oakwood Pharmacy',
        relationship: 'Local Pharmacist',
        phone: '+1 (555) 642-1190',
        isPrimary: false,
      },
    ],
    notes: [
      {
        id: 'note-1',
        author: 'David Vance',
        message: 'Refilled Lisinopril 30-day supply. Placed morning bottle on kitchen tray.',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
  };
}
