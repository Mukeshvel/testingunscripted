-- DoseBridge Supabase Database Schema & Row-Level Security Policies
-- Run in Supabase SQL Editor or via `supabase db push`

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Patient Profiles
CREATE TABLE IF NOT EXISTS public.patient_profiles (
  id TEXT PRIMARY KEY,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  age INTEGER DEFAULT 65,
  profile_tag TEXT NOT NULL DEFAULT '',
  scenario_summary TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta')),
  mode TEXT NOT NULL DEFAULT 'visual_zero_text',
  onboarding_completed BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Authorized Caregiver Relationships (OTP login alone never grants caregiver access; explicit consent required)
CREATE TABLE IF NOT EXISTS public.caregiver_authorizations (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  caregiver_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  caregiver_email TEXT,
  caregiver_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  phone TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  consent_granted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Accessibility Preferences
CREATE TABLE IF NOT EXISTS public.accessibility_preferences (
  patient_id TEXT PRIMARY KEY REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
  large_text BOOLEAN NOT NULL DEFAULT TRUE,
  auto_speak_guidance BOOLEAN NOT NULL DEFAULT TRUE,
  speech_speed TEXT NOT NULL DEFAULT 'normal',
  haptic_cues BOOLEAN NOT NULL DEFAULT TRUE,
  audio_first_mode BOOLEAN NOT NULL DEFAULT FALSE,
  speech_provider TEXT NOT NULL DEFAULT 'browser_web_speech',
  follow_up_max_attempts INTEGER NOT NULL DEFAULT 2,
  follow_up_interval_seconds INTEGER NOT NULL DEFAULT 8,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Prescriptions & Approved Medication Plans
CREATE TABLE IF NOT EXISTS public.prescriptions_and_plans (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL CHECK (record_type IN ('draft', 'approved_medication')),
  approval_status TEXT NOT NULL DEFAULT 'pending_review',
  submitted_by TEXT,
  approved_by TEXT,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Registered Medicine References (package photos, barcodes, tactile marks)
CREATE TABLE IF NOT EXISTS public.registered_medicine_references (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  medication_name TEXT NOT NULL,
  strength TEXT NOT NULL,
  barcode_value TEXT,
  package_image_url TEXT,
  tactile_symbol TEXT NOT NULL DEFAULT 'none',
  tactile_note TEXT NOT NULL DEFAULT '',
  verified_by_human BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Medication Events
CREATE TABLE IF NOT EXISTS public.medication_events (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  medication_id TEXT NOT NULL,
  medication_name TEXT NOT NULL,
  strength TEXT NOT NULL,
  slot TEXT NOT NULL,
  scheduled_time TEXT NOT NULL,
  event_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'upcoming',
  follow_up_attempts INTEGER NOT NULL DEFAULT 0,
  max_follow_up_attempts INTEGER NOT NULL DEFAULT 2,
  duplicate_attempt_count INTEGER NOT NULL DEFAULT 0,
  last_reminder_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Reported Intake History
CREATE TABLE IF NOT EXISTS public.reported_intake_history (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  medication_id TEXT NOT NULL,
  medication_name TEXT NOT NULL,
  strength TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  slot TEXT NOT NULL,
  dose_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('taken', 'skipped')),
  recorded_by TEXT NOT NULL,
  note TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Detected Barriers
CREATE TABLE IF NOT EXISTS public.detected_barriers (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  medication_id TEXT,
  barrier_type TEXT NOT NULL,
  utterance TEXT,
  source TEXT NOT NULL DEFAULT 'interactive',
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Assistance Memory (Task-level accessibility map + teach-back outcomes)
CREATE TABLE IF NOT EXISTS public.assistance_memory (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  task_key TEXT NOT NULL,
  preferred_method TEXT NOT NULL,
  method_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  success_count INTEGER NOT NULL DEFAULT 0,
  failure_count INTEGER NOT NULL DEFAULT 0,
  last_teach_back_passed BOOLEAN,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (patient_id, task_key)
);

-- 10. Escalations & Notifications
CREATE TABLE IF NOT EXISTS public.escalations_and_notifications (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('caregiver_alert', 'support_request', 'outreach_delivery')),
  channel TEXT,
  recipient TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'simulated_demo',
  severity TEXT DEFAULT 'info',
  title TEXT,
  message TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Snapshot workspace sync table for atomic cross-device hydration
CREATE TABLE IF NOT EXISTS public.dosebridge_workspace_snapshots (
  workspace_key TEXT PRIMARY KEY,
  state_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security across all tables
ALTER TABLE public.patient_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caregiver_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accessibility_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions_and_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registered_medicine_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reported_intake_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detected_barriers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistance_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalations_and_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dosebridge_workspace_snapshots ENABLE ROW LEVEL SECURITY;

-- Authorization helper function: ensures authenticated user is either patient owner OR explicitly consented caregiver
CREATE OR REPLACE FUNCTION public.is_authorized_for_patient(target_patient_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.patient_profiles p
    WHERE p.id = target_patient_id AND p.owner_user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.caregiver_authorizations c
    WHERE c.patient_id = target_patient_id
      AND c.caregiver_user_id = auth.uid()
      AND c.consent_granted = TRUE
  );
$$;

CREATE POLICY "Patients and consented caregivers manage profiles"
  ON public.patient_profiles
  FOR ALL
  USING (public.is_authorized_for_patient(id));

CREATE POLICY "Patients manage caregiver consent records"
  ON public.caregiver_authorizations
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to preferences"
  ON public.accessibility_preferences
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to prescriptions and plans"
  ON public.prescriptions_and_plans
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to registered medicine references"
  ON public.registered_medicine_references
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to medication events"
  ON public.medication_events
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to intake history"
  ON public.reported_intake_history
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to detected barriers"
  ON public.detected_barriers
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to assistance memory"
  ON public.assistance_memory
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));

CREATE POLICY "Authorized access to escalations and notifications"
  ON public.escalations_and_notifications
  FOR ALL
  USING (public.is_authorized_for_patient(patient_id));
