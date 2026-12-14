import type {
  DoseBridgeState,
  MealContext,
  PillColor,
  PillShape,
  TactileSymbol,
  TimeSlot,
} from '../types/dosebridge';

export const ASSET_IMAGES = {
  lisinopril: '/src/assets/images/med_pkg_lisinopril_1797269118273.jpg',
  metformin: '/src/assets/images/med_pkg_metformin_1797269120667.jpg',
  atorvastatin: '/src/assets/images/med_pkg_atorvastatin_1797269121114.jpg',
  eyedrops: '/src/assets/images/med_pkg_eyedrops_1797269120243.jpg',
  sampleRx: '/src/assets/images/rx_sample_clinic_1797269120917.jpg',
} as const;

export const SLOT_META: Record<
  TimeSlot,
  {
    label: string;
    taLabel: string;
    defaultTime: string;
    spokenPeriodEn: string;
    spokenPeriodTa: string;
    order: number;
  }
> = {
  morning: {
    label: 'Morning',
    taLabel: 'காலை',
    defaultTime: '08:00',
    spokenPeriodEn: 'morning',
    spokenPeriodTa: 'காலை நேரம்',
    order: 1,
  },
  midday: {
    label: 'Midday',
    taLabel: 'மதியம்',
    defaultTime: '13:00',
    spokenPeriodEn: 'afternoon',
    spokenPeriodTa: 'மதிய உணவு நேரம்',
    order: 2,
  },
  evening: {
    label: 'Evening',
    taLabel: 'மாலை',
    defaultTime: '18:00',
    spokenPeriodEn: 'evening',
    spokenPeriodTa: 'மாலை நேரம்',
    order: 3,
  },
  bedtime: {
    label: 'Bedtime',
    taLabel: 'இரவு',
    defaultTime: '21:30',
    spokenPeriodEn: 'bedtime',
    spokenPeriodTa: 'இரவு தூங்கும் முன்',
    order: 4,
  },
};

export const MEAL_META: Record<
  MealContext,
  {
    label: string;
    spokenEn: string;
    spokenTa: string;
    shortCue: string;
  }
> = {
  with_food: {
    label: 'After food',
    spokenEn: 'Take this right after eating a meal.',
    spokenTa: 'உணவு சாப்பிட்ட பிறகு எடுத்துக் கொள்ளவும்.',
    shortCue: 'After food',
  },
  before_meal: {
    label: 'Before meal',
    spokenEn: 'Take this 30 minutes before eating.',
    spokenTa: 'உணவுக்கு அரை மணி நேரம் முன் எடுத்துக் கொள்ளவும்.',
    shortCue: 'Before meal',
  },
  with_water: {
    label: 'With full glass of water',
    spokenEn: 'Swallow with a full glass of clean water.',
    spokenTa: 'ஒரு முழு டம்ளர் தண்ணீருடன் விழுங்கவும்.',
    shortCue: 'Full glass of water',
  },
  any_time: {
    label: 'With or without food',
    spokenEn: 'You may take this with or without food.',
    spokenTa: 'உணவுக்கு முன் அல்லது பின் எப்போது வேண்டுமானாலும் எடுக்கலாம்.',
    shortCue: 'Any meal state',
  },
};

export const PILL_COLOR_META: Record<
  PillColor,
  { label: string; taLabel: string; fill: string; secondary: string; stroke: string }
> = {
  white: {
    label: 'White',
    taLabel: 'வெள்ளை',
    fill: '#F8FAFC',
    secondary: '#E2E8F0',
    stroke: '#475569',
  },
  blue: {
    label: 'Blue',
    taLabel: 'நீலம்',
    fill: '#60A5FA',
    secondary: '#DBEAFE',
    stroke: '#1D4ED8',
  },
  coral: {
    label: 'Coral',
    taLabel: 'சிவப்பு',
    fill: '#F87171',
    secondary: '#FEE2E2',
    stroke: '#B91C1C',
  },
  amber: {
    label: 'Amber',
    taLabel: 'மஞ்சள்',
    fill: '#FBBF24',
    secondary: '#FEF3C7',
    stroke: '#B45309',
  },
  mint: {
    label: 'Green',
    taLabel: 'பச்சை',
    fill: '#34D399',
    secondary: '#D1FAE5',
    stroke: '#047857',
  },
  lavender: {
    label: 'Lavender',
    taLabel: 'ஊதா',
    fill: '#A78BFA',
    secondary: '#EDE9FE',
    stroke: '#6D28D9',
  },
};

export const PILL_SHAPE_META: Record<PillShape, { label: string; taLabel: string }> = {
  round: { label: 'Round tablet', taLabel: 'வட்ட மாத்திரை' },
  oval: { label: 'Oval tablet', taLabel: 'நீள்வட்ட மாத்திரை' },
  capsule: { label: 'Capsule', taLabel: 'கேப்சூல்' },
  diamond: { label: 'Diamond tablet', taLabel: 'வைர வடிவ மாத்திரை' },
  dropper: { label: 'Eye dropper bottle', taLabel: 'கண் சொட்டு மருந்து' },
};

export const TACTILE_SYMBOL_META: Record<TactileSymbol, { label: string }> = {
  circle: { label: '1 Raised Dot (Circle)' },
  triangle: { label: 'Raised Triangle Notch' },
  star: { label: 'Star Tactile Sticker' },
  diamond: { label: 'Diamond Tactile Ridge' },
  none: { label: 'No tactile mark' },
};

export function getLocalDateString(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDemoState(): DoseBridgeState {
  const today = getLocalDateString(0);
  const yesterday = getLocalDateString(-1);

  return {
    version: 2,
    activePatientId: 'patient-lakshmi',
    acceleratedDemoMode: true,
    patients: [
      {
        id: 'patient-lakshmi',
        name: 'Lakshmi Narayanan',
        age: 64,
        profileTag: 'Tamil · Non-Reader',
        scenarioSummary:
          'Cannot read printed labels. Relies on spoken Tamil audio, sun/moon/meal visuals, real box photos, and tactile stickers.',
        language: 'ta',
        mode: 'visual_zero_text',
        onboardingCompleted: true,
        preferences: {
          highContrast: false,
          largeText: true,
          autoSpeakGuidance: true,
          speechSpeed: 'slow',
          hapticCues: true,
          audioFirstMode: false,
          speechProvider: 'browser_web_speech',
          followUpMaxAttempts: 2,
          followUpIntervalSeconds: 8,
        },
        contacts: [
          {
            id: 'c-lak-1',
            name: 'Karthik Narayanan',
            relationship: 'Son & Primary Caregiver',
            phone: '+91 98400 12345',
            isPrimary: true,
          },
          {
            id: 'c-lak-2',
            name: 'Dr. R. S. Kumar',
            relationship: 'Outpatient Clinic Support',
            phone: '+91 44 1234 5678',
            isPrimary: false,
          },
        ],
        notes: [
          {
            id: 'n-lak-1',
            author: 'Karthik Narayanan',
            message:
              'Placed raised triangle tactile sticker on Metformin bottle near kitchen rice jar.',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
          },
        ],
        taskAccessibilityMap: {
          'identify:med-lak-metformin': {
            taskKey: 'identify:med-lak-metformin',
            preferredMethod: 'package_photo_tactile',
            methodScores: { package_photo_tactile: 2 },
            successCount: 2,
            failureCount: 0,
            lastUpdated: new Date(Date.now() - 86400000).toISOString(),
          },
        },
        assistanceHistory: [
          {
            id: 'ah-lak-1',
            patientId: 'patient-lakshmi',
            medicationId: 'med-lak-metformin',
            medicationName: 'Metformin',
            barrier: 'cannot_identify_medicine',
            methodUsed: 'package_photo_tactile',
            adaptationReason: 'Switched from text name to bottle photograph + orange cap tactile cue.',
            teachBackPrompt: 'Confirmed bottle with orange cap and triangle mark.',
            teachBackPassed: true,
            worked: true,
            escalated: false,
            timestamp: new Date(Date.now() - 86400000).toISOString(),
          },
        ],
      },
      {
        id: 'patient-arthur',
        name: 'Arthur Pendelton',
        age: 72,
        profileTag: 'Post-Eye-Surgery · Low Vision',
        scenarioSummary:
          'Temporary blurry vision following cataract surgery. Needs high-contrast display, giant eye-dropper visuals, and timing anchors.',
        language: 'en',
        mode: 'high_contrast_post_op',
        onboardingCompleted: true,
        preferences: {
          highContrast: true,
          largeText: true,
          autoSpeakGuidance: true,
          speechSpeed: 'normal',
          hapticCues: true,
          audioFirstMode: false,
          speechProvider: 'browser_web_speech',
          followUpMaxAttempts: 2,
          followUpIntervalSeconds: 8,
        },
        contacts: [
          {
            id: 'c-art-1',
            name: 'Claire Pendelton',
            relationship: 'Daughter & Caregiver',
            phone: '+1 (555) 482-9012',
            isPrimary: true,
          },
        ],
        notes: [
          {
            id: 'n-art-1',
            author: 'Claire Pendelton',
            message: 'Post-op Day 3: keep eye drops separate from blood pressure box.',
            createdAt: new Date(Date.now() - 43200000).toISOString(),
          },
        ],
        taskAccessibilityMap: {},
        assistanceHistory: [],
      },
      {
        id: 'patient-meera',
        name: 'Meera Krishnan',
        age: 58,
        profileTag: 'Completely Blind · Audio-First',
        scenarioSummary:
          'Completely blind. Uses Audio-First Screenless Quadrant Mode with screen-reader landmarks, spoken teach-back, and tactile dots.',
        language: 'en',
        mode: 'audio_first_blind',
        onboardingCompleted: true,
        preferences: {
          highContrast: true,
          largeText: true,
          autoSpeakGuidance: true,
          speechSpeed: 'crisp',
          hapticCues: true,
          audioFirstMode: true,
          speechProvider: 'browser_web_speech',
          followUpMaxAttempts: 2,
          followUpIntervalSeconds: 8,
        },
        contacts: [
          {
            id: 'c-mee-1',
            name: 'Arjun Krishnan',
            relationship: 'Spouse & Caregiver',
            phone: '+1 (555) 903-4421',
            isPrimary: true,
          },
        ],
        notes: [
          {
            id: 'n-mee-1',
            author: 'Arjun Krishnan',
            message: 'Morning tablet has 1 tactile dot; bedtime carton has diamond ridge.',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
          },
        ],
        taskAccessibilityMap: {
          'timing:med-mee-atorvastatin': {
            taskKey: 'timing:med-mee-atorvastatin',
            preferredMethod: 'audio_first_screenless',
            methodScores: { audio_first_screenless: 3 },
            successCount: 3,
            failureCount: 0,
            lastUpdated: new Date(Date.now() - 36000000).toISOString(),
          },
        },
        assistanceHistory: [],
      },
    ],
    medications: [
      // Lakshmi (Tamil non-reader)
      {
        id: 'med-lak-metformin',
        patientId: 'patient-lakshmi',
        name: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        duration: '30 days',
        route: 'Oral tablet',
        shape: 'oval',
        color: 'white',
        slots: ['morning', 'evening'],
        mealContext: 'with_food',
        specialInstructions: 'Take one white oval tablet after morning and evening meals.',
        spokenGuidanceEn:
          'Take one white oval tablet of Metformin after your meal from the bottle with the orange cap.',
        spokenGuidanceTa:
          'காலை மற்றும் மாலை உணவு சாப்பிட்ட பிறகு, ஆரஞ்சு மூடி கொண்ட பாட்டிலில் உள்ள ஒரு வெள்ளை நீள்வட்ட மாத்திரையை எடுக்கவும்.',
        packageImageUrl: ASSET_IMAGES.metformin,
        barcodeValue: '8901234560011',
        tactileSymbol: 'triangle',
        tactileNote: 'Orange cap bottle with raised triangle sticker',
        approvalStatus: 'approved',
        approvedBy: 'Pharmacist Support Desk (Simulated)',
        approvedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        id: 'med-lak-lisinopril',
        patientId: 'patient-lakshmi',
        name: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        duration: '30 days',
        route: 'Oral tablet',
        shape: 'round',
        color: 'white',
        slots: ['morning'],
        mealContext: 'with_water',
        specialInstructions: 'Take one round tablet each morning with a full glass of water.',
        spokenGuidanceEn:
          'Take one round tablet from the teal-and-white Lisinopril box in the morning with water.',
        spokenGuidanceTa:
          'காலை நேரத்தில், பச்சை மற்றும் வெள்ளை பெட்டியில் உள்ள ஒரு வட்ட மாத்திரையை ஒரு டம்ளர் தண்ணீருடன் எடுக்கவும்.',
        packageImageUrl: ASSET_IMAGES.lisinopril,
        barcodeValue: '1234567830',
        tactileSymbol: 'circle',
        tactileNote: 'White box with teal stripe and 1 raised circle dot',
        approvalStatus: 'approved',
        approvedBy: 'Pharmacist Support Desk (Simulated)',
        approvedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        id: 'med-lak-atorvastatin',
        patientId: 'patient-lakshmi',
        name: 'Atorvastatin',
        strength: '20 mg',
        quantity: 2,
        duration: '30 days',
        route: 'Oral tablet',
        shape: 'oval',
        color: 'lavender',
        slots: ['bedtime'],
        mealContext: 'any_time',
        specialInstructions: 'Take two tablets from the lavender box before sleeping.',
        spokenGuidanceEn:
          'At bedtime, take two tablets from the lavender Atorvastatin carton.',
        spokenGuidanceTa:
          'இரவு தூங்குவதற்கு முன், ஊதா நிற பெட்டியில் உள்ள இரண்டு மாத்திரைகளை எடுக்கவும்.',
        packageImageUrl: ASSET_IMAGES.atorvastatin,
        barcodeValue: '8901234567890',
        tactileSymbol: 'diamond',
        tactileNote: 'Lavender carton with diamond tactile ridge',
        approvalStatus: 'approved',
        approvedBy: 'Pharmacist Support Desk (Simulated)',
        approvedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      // Arthur (Post-cataract temporary visual impairment)
      {
        id: 'med-art-eyedrops',
        patientId: 'patient-arthur',
        name: 'Moxifloxacin Eye Drops',
        strength: '0.5% w/v',
        quantity: 1,
        duration: '14 days',
        route: 'Ophthalmic drops (right eye)',
        shape: 'dropper',
        color: 'mint',
        slots: ['morning', 'midday', 'evening'],
        mealContext: 'any_time',
        specialInstructions: 'Place 1 drop in the operated eye three times daily.',
        spokenGuidanceEn:
          'Gently tilt your head back and place one drop from the dark green cap dropper bottle into your right eye.',
        spokenGuidanceTa:
          'தலையை லேசாக பின்னால் சாய்த்து, பச்சை மூடி கொண்ட சொட்டு மருந்தில் இருந்து ஒரு சொட்டு கண்ணில் விடவும்.',
        packageImageUrl: ASSET_IMAGES.eyedrops,
        barcodeValue: 'MF789205',
        tactileSymbol: 'star',
        tactileNote: 'Small dropper bottle with ridged teal cap and star sticker',
        approvalStatus: 'approved',
        approvedBy: 'Post-Op Nurse Review (Simulated)',
        approvedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      {
        id: 'med-art-lisinopril',
        patientId: 'patient-arthur',
        name: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        duration: '30 days',
        route: 'Oral tablet',
        shape: 'round',
        color: 'blue',
        slots: ['morning'],
        mealContext: 'with_water',
        specialInstructions: 'One tablet in the morning with water.',
        spokenGuidanceEn:
          'Take one round tablet from the teal Lisinopril box with a glass of water.',
        spokenGuidanceTa:
          'காலை ஒரு வட்ட மாத்திரையை தண்ணீருடன் எடுக்கவும்.',
        packageImageUrl: ASSET_IMAGES.lisinopril,
        barcodeValue: '1234567830',
        tactileSymbol: 'circle',
        tactileNote: 'Teal stripe box with raised dot',
        approvalStatus: 'approved',
        approvedBy: 'Post-Op Nurse Review (Simulated)',
        approvedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      // Meera (Completely blind, audio-first)
      {
        id: 'med-mee-metformin',
        patientId: 'patient-meera',
        name: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        duration: '30 days',
        route: 'Oral tablet',
        shape: 'oval',
        color: 'white',
        slots: ['morning', 'evening'],
        mealContext: 'with_food',
        specialInstructions: 'One tablet after breakfast and dinner.',
        spokenGuidanceEn:
          'Feel for the bottle with the raised triangle sticker and orange cap. Take one tablet after your meal.',
        spokenGuidanceTa:
          'முக்கோண அடையாளம் உள்ள ஆரஞ்சு மூடி பாட்டிலில் இருந்து ஒரு மாத்திரையை உணவுக்குப் பின் எடுக்கவும்.',
        packageImageUrl: ASSET_IMAGES.metformin,
        barcodeValue: '8901234560011',
        tactileSymbol: 'triangle',
        tactileNote: 'Orange safety cap with raised triangle tactile mark',
        approvalStatus: 'approved',
        approvedBy: 'Support Pharmacist (Simulated)',
        approvedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
      {
        id: 'med-mee-atorvastatin',
        patientId: 'patient-meera',
        name: 'Atorvastatin',
        strength: '20 mg',
        quantity: 1,
        duration: '30 days',
        route: 'Oral tablet',
        shape: 'diamond',
        color: 'lavender',
        slots: ['bedtime'],
        mealContext: 'any_time',
        specialInstructions: 'One tablet at bedtime.',
        spokenGuidanceEn:
          'At bedtime, find the blister carton with the diamond tactile ridge and take one tablet.',
        spokenGuidanceTa:
          'இரவு தூங்கும் முன் வைர அடையாளம் உள்ள பெட்டியில் இருந்து ஒரு மாத்திரை எடுக்கவும்.',
        packageImageUrl: ASSET_IMAGES.atorvastatin,
        barcodeValue: '8901234567890',
        tactileSymbol: 'diamond',
        tactileNote: 'Carton with diamond ridge on side edge',
        approvalStatus: 'approved',
        approvedBy: 'Support Pharmacist (Simulated)',
        approvedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        active: true,
        createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
    ],
    prescriptionDrafts: [
      {
        id: 'draft-demo-pending',
        patientId: 'patient-lakshmi',
        patientName: 'Lakshmi Narayanan',
        submittedBy: 'Karthik Narayanan (Family)',
        submittedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        imageUrl: ASSET_IMAGES.sampleRx,
        fileName: 'apollo-outpatient-rx.jpg',
        extractionSource: 'mock-demo',
        status: 'pending_review',
        items: [
          {
            id: 'item-amlodipine-draft',
            medicineName: 'Amlodipine',
            strength: '5 mg',
            quantity: 1,
            timing: ['morning'],
            duration: '30 days',
            route: 'Oral tablet',
            specialInstructions: 'Once daily, morning, before food',
            uncertainFields: [],
            missingFields: ['packageImageUrl'],
            confidenceNote:
              'Awaiting Support Workspace review & physical package reference confirmation before publishing to patient schedule.',
            shape: 'round',
            color: 'amber',
            mealContext: 'before_meal',
            tactileSymbol: 'star',
            tactileNote: 'Assign tactile symbol before publishing',
          },
        ],
      },
    ],
    logs: [
      {
        id: 'log-lak-yest-1',
        patientId: 'patient-lakshmi',
        medicationId: 'med-lak-lisinopril',
        medicationName: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        slot: 'morning',
        date: yesterday,
        status: 'taken',
        recordedAt: `${yesterday}T08:10:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-lak-yest-2',
        patientId: 'patient-lakshmi',
        medicationId: 'med-lak-metformin',
        medicationName: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        slot: 'morning',
        date: yesterday,
        status: 'taken',
        recordedAt: `${yesterday}T08:30:00`,
        recordedBy: 'patient',
      },
      {
        id: 'log-lak-today-1',
        patientId: 'patient-lakshmi',
        medicationId: 'med-lak-lisinopril',
        medicationName: 'Lisinopril',
        strength: '10 mg',
        quantity: 1,
        slot: 'morning',
        date: today,
        status: 'taken',
        recordedAt: `${today}T08:06:00`,
        recordedBy: 'patient',
      },
    ],
    events: [],
    alerts: [
      {
        id: 'alert-demo-1',
        patientId: 'patient-lakshmi',
        patientName: 'Lakshmi Narayanan',
        severity: 'info',
        title: 'New Prescription Awaiting Support Verification',
        message:
          'Amlodipine 5 mg was extracted from clinic Rx and queued in Support Workspace for verification.',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        acknowledged: false,
      },
    ],
    supportRequests: [
      {
        id: 'sr-demo-1',
        patientId: 'patient-lakshmi',
        patientName: 'Lakshmi Narayanan',
        type: 'prescription_review',
        summary: 'Verify extracted Amlodipine 5 mg prescription before publishing to patient voice plan.',
        status: 'open',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
    outreachLogs: [],
  };
}
