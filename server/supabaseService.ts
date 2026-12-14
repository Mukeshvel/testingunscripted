import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseStatus {
  configured: boolean;
  urlPresent: boolean;
  serviceRolePresent: boolean;
  mode: 'supabase' | 'local-demo';
}

export interface AuthSessionResult {
  authenticated: boolean;
  mode: 'supabase' | 'local-demo';
  email: string;
  userId: string;
  otpVerifiedOnly: boolean;
  caregiverAuthorized: boolean;
  authorizedPatientIds: string[];
  authorizationReason: string;
}

const demoConsentRegistry = new Map<
  string,
  { caregiverName: string; patientIds: string[]; consentGranted: boolean }
>([
  [
    'caregiver@dosebridge.demo',
    {
      caregiverName: 'Karthik Narayanan',
      patientIds: ['patient-lakshmi', 'patient-arthur', 'patient-meera'],
      consentGranted: true,
    },
  ],
]);

export function getSupabaseStatus(): SupabaseStatus {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  const configured = Boolean(url && (serviceKey || anonKey));
  return {
    configured,
    urlPresent: Boolean(url),
    serviceRolePresent: Boolean(serviceKey),
    mode: configured ? 'supabase' : 'local-demo',
  };
}

function createServerSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function requestOtpLogin(email: string): Promise<{
  sent: boolean;
  mode: 'supabase' | 'local-demo';
  message: string;
  demoOtpCode?: string;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('A valid email address is required.');
  }

  const client = createServerSupabaseClient();
  if (!client) {
    return {
      sent: true,
      mode: 'local-demo',
      demoOtpCode: '123456',
      message:
        'Supabase is not configured. Local Demo OTP code "123456" is ready for testing. Note: OTP verification alone never grants caregiver authorization without patient consent.',
    };
  }

  const { error } = await client.auth.signInWithOtp({
    email: cleanEmail,
    options: { shouldCreateUser: true },
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    sent: true,
    mode: 'supabase',
    message: `One-time verification code sent to ${cleanEmail}.`,
  };
}

/**
 * Verifies OTP identity AND checks explicit caregiver consent separately.
 * OTP authentication alone NEVER automatically authorizes caregiver access.
 */
export async function verifyOtpAndCheckCaregiverConsent(params: {
  email: string;
  token: string;
  requestedPatientId?: string;
}): Promise<AuthSessionResult> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanToken = params.token.trim();

  if (!cleanEmail || !cleanToken) {
    throw new Error('Email and OTP verification code are required.');
  }

  const client = createServerSupabaseClient();
  if (!client) {
    if (cleanToken !== '123456') {
      throw new Error('Invalid demo OTP code. Use 123456 in Local Demo Mode.');
    }
    const consentEntry = demoConsentRegistry.get(cleanEmail);
    const hasConsent = Boolean(consentEntry && consentEntry.consentGranted);
    const authorizedPatientIds = hasConsent ? consentEntry!.patientIds : [];
    const requestedOk = params.requestedPatientId
      ? authorizedPatientIds.includes(params.requestedPatientId)
      : hasConsent;

    return {
      authenticated: true,
      mode: 'local-demo',
      email: cleanEmail,
      userId: `demo-user-${cleanEmail}`,
      otpVerifiedOnly: true,
      caregiverAuthorized: requestedOk,
      authorizedPatientIds,
      authorizationReason: requestedOk
        ? 'Verified OTP + explicit patient consent found in local authorization registry.'
        : 'OTP verified, but this email does not have patient-granted caregiver consent. Caregiver actions remain restricted.',
    };
  }

  const { data, error } = await client.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'email',
  });

  if (error || !data.user) {
    throw new Error(error?.message || 'OTP verification failed.');
  }

  // Check explicit caregiver_authorizations table separately (consent_granted = true)
  const { data: authRows, error: authErr } = await client
    .from('caregiver_authorizations')
    .select('patient_id, consent_granted')
    .eq('caregiver_email', cleanEmail)
    .eq('consent_granted', true);

  if (authErr) {
    return {
      authenticated: true,
      mode: 'supabase',
      email: cleanEmail,
      userId: data.user.id,
      otpVerifiedOnly: true,
      caregiverAuthorized: false,
      authorizedPatientIds: [],
      authorizationReason:
        'OTP verified, but caregiver authorization lookup failed or schema not yet applied.',
    };
  }

  const authorizedIds = (authRows ?? []).map((r) => String(r.patient_id));
  const authorized = params.requestedPatientId
    ? authorizedIds.includes(params.requestedPatientId)
    : authorizedIds.length > 0;

  return {
    authenticated: true,
    mode: 'supabase',
    email: cleanEmail,
    userId: data.user.id,
    otpVerifiedOnly: true,
    caregiverAuthorized: authorized,
    authorizedPatientIds: authorizedIds,
    authorizationReason: authorized
      ? 'OTP verified and explicit patient consent confirmed.'
      : 'OTP verified, but no explicit patient consent record exists for this caregiver.',
  };
}

export async function grantLocalDemoCaregiverConsent(
  email: string,
  patientId: string,
  caregiverName: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const existing = demoConsentRegistry.get(cleanEmail);
  const patientIds = existing
    ? Array.from(new Set([...existing.patientIds, patientId]))
    : [patientId];
  demoConsentRegistry.set(cleanEmail, {
    caregiverName: caregiverName || 'Authorized Caregiver',
    patientIds,
    consentGranted: true,
  });

  const client = createServerSupabaseClient();
  if (client) {
    await client.from('caregiver_authorizations').upsert({
      id: `consent-${patientId}-${cleanEmail}`,
      patient_id: patientId,
      caregiver_email: cleanEmail,
      caregiver_name: caregiverName || 'Authorized Caregiver',
      relationship: 'Consented Family Caregiver',
      phone: '',
      consent_granted: true,
      consent_granted_at: new Date().toISOString(),
    });
  }
}

export async function syncWorkspaceToSupabase(
  workspaceKey: string,
  stateJson: unknown
): Promise<{ synced: boolean; mode: 'supabase' | 'local-demo'; updatedAt: string }> {
  const updatedAt = new Date().toISOString();
  const client = createServerSupabaseClient();
  if (!client) {
    return { synced: false, mode: 'local-demo', updatedAt };
  }

  const { error } = await client
    .from('dosebridge_workspace_snapshots')
    .upsert({
      workspace_key: workspaceKey,
      state_json: stateJson,
      updated_at: updatedAt,
    });

  if (error) {
    throw new Error(`Supabase sync error: ${error.message}`);
  }

  return { synced: true, mode: 'supabase', updatedAt };
}

export async function loadWorkspaceFromSupabase(workspaceKey: string): Promise<{
  found: boolean;
  mode: 'supabase' | 'local-demo';
  stateJson?: unknown;
  updatedAt?: string;
}> {
  const client = createServerSupabaseClient();
  if (!client) {
    return { found: false, mode: 'local-demo' };
  }

  const { data, error } = await client
    .from('dosebridge_workspace_snapshots')
    .select('state_json, updated_at')
    .eq('workspace_key', workspaceKey)
    .maybeSingle();

  if (error || !data) {
    return { found: false, mode: 'supabase' };
  }

  return {
    found: true,
    mode: 'supabase',
    stateJson: data.state_json,
    updatedAt: String(data.updated_at),
  };
}
