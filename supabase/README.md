# DoseBridge Supabase Setup

1. Create a new Supabase project at https://supabase.com.
2. Open the **SQL Editor** in your Supabase Dashboard and execute `supabase/migrations/001_dosebridge_schema.sql`.
3. Copy your Project URL, `anon` key, and `service_role` key into your server `.env` file:
   ```env
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```
4. **Security & Consent Model**:
   - All Supabase calls stay strictly on the Express backend (`server/supabaseService.ts`).
   - OTP verification only confirms the caller's email/phone identity; it **never** grants caregiver access automatically. Caregiver access requires a verified record in `caregiver_authorizations` with `consent_granted = true`.
   - When `SUPABASE_URL` or keys are omitted, DoseBridge runs seamlessly in Local Demonstration Mode backed by `localStorage` and in-memory server scheduling.
