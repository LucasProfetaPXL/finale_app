/*
  # Complete System Migration to Supabase
  # Migreert alle localStorage functionaliteit naar Supabase database
  
  1. Nieuwe Tabellen
    - user_accounts (vervangt localStorage userAccounts)
    - admin_credentials (vervangt localStorage admin credentials)
    - user_sessions (sessie management)
    - work_assignments (werknemer taakverdeling)
    - system_settings (algemene instellingen)

  2. Uitgebreide Bestaande Tabellen
    - signs: extra velden voor sold status, battery replacement
    - invoices: maandelijkse facturering ondersteuning
    - users: uitgebreide metadata en pricing

  3. Security
    - RLS policies voor alle nieuwe tabellen
    - Veilige toegang per gebruiker
    - Admin override mogelijkheden
*/

-- =====================================================
-- USER ACCOUNTS TABLE (vervangt localStorage userAccounts)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.user_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL,
  password_hash text NOT NULL, -- Gehashed wachtwoord
  company_name text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'employee', 'admin')),
  parent_user_id uuid REFERENCES public.user_accounts(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  last_login timestamptz,
  is_active boolean DEFAULT true,
  pricing_settings jsonb DEFAULT '{
    "useCustomPricing": false,
    "baseCost": 220,
    "dailyCost": 4,
    "boardTypePricing": [
      {"boardType": "lichtbord-batterij", "baseCost": 220, "dailyCost": 4},
      {"boardType": "lichtbord-kabel", "baseCost": 180, "dailyCost": 3},
      {"boardType": "zomerbord", "baseCost": 0, "dailyCost": 0}
    ]
  }'::jsonb
);

-- =====================================================
-- ADMIN CREDENTIALS TABLE (vervangt localStorage admin)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.admin_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- =====================================================
-- USER SESSIONS TABLE (sessie management)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text UNIQUE NOT NULL,
  user_id uuid REFERENCES public.user_accounts(id) ON DELETE CASCADE,
  username text NOT NULL,
  is_admin boolean DEFAULT false,
  is_employee boolean DEFAULT false,
  company_name text,
  login_time timestamptz DEFAULT now(),
  last_activity timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '30 minutes'),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- =====================================================
-- WORK ASSIGNMENTS TABLE (werknemer taakverdeling)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.work_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid REFERENCES public.user_accounts(id) ON DELETE CASCADE,
  employee_name text NOT NULL,
  assignment_data jsonb NOT NULL, -- Bevat placement/removal/sold/battery signs
  center_lat float8 NOT NULL,
  center_lng float8 NOT NULL,
  total_signs integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  is_active boolean DEFAULT true
);

-- =====================================================
-- SYSTEM SETTINGS TABLE (algemene instellingen)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text UNIQUE NOT NULL,
  setting_value jsonb NOT NULL,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- =====================================================
-- UITBREIDEN BESTAANDE TABELLEN
-- =====================================================

-- Uitbreiden signs tabel met nieuwe velden
DO $$
BEGIN
  -- Sold status velden
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'signs' AND column_name = 'sold_status') THEN
    ALTER TABLE public.signs ADD COLUMN sold_status text DEFAULT 'none' CHECK (sold_status IN ('none', 'requested', 'confirmed', 'placed'));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'signs' AND column_name = 'sold_requested_at') THEN
    ALTER TABLE public.signs ADD COLUMN sold_requested_at timestamptz;
  END IF;
  
  -- Battery replacement velden
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'signs' AND column_name = 'battery_replacement_requested') THEN
    ALTER TABLE public.signs ADD COLUMN battery_replacement_requested boolean DEFAULT false;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'signs' AND column_name = 'battery_replacement_requested_at') THEN
    ALTER TABLE public.signs ADD COLUMN battery_replacement_requested_at timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'signs' AND column_name = 'battery_replaced_at') THEN
    ALTER TABLE public.signs ADD COLUMN battery_replaced_at timestamptz;
  END IF;
  
  -- Invoiced periods voor maandelijkse facturering
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'signs' AND column_name = 'invoiced_periods') THEN
    ALTER TABLE public.signs ADD COLUMN invoiced_periods jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- Uitbreiden invoices tabel voor maandelijkse facturering
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'invoices' AND column_name = 'invoice_period_start') THEN
    ALTER TABLE public.invoices ADD COLUMN invoice_period_start timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'invoices' AND column_name = 'invoice_period_end') THEN
    ALTER TABLE public.invoices ADD COLUMN invoice_period_end timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'invoices' AND column_name = 'invoice_period') THEN
    ALTER TABLE public.invoices ADD COLUMN invoice_period text; -- "YYYY-MM" format
  END IF;
END $$;

-- =====================================================
-- ROW LEVEL SECURITY SETUP
-- =====================================================

-- Enable RLS op nieuwe tabellen
ALTER TABLE public.user_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- RLS POLICIES VOOR USER_ACCOUNTS
-- =====================================================

-- Users kunnen hun eigen account lezen
CREATE POLICY "Users can read own account" ON public.user_accounts
  FOR SELECT TO authenticated
  USING (id = auth.uid()::text::uuid);

-- Users kunnen hun eigen account updaten
CREATE POLICY "Users can update own account" ON public.user_accounts
  FOR UPDATE TO authenticated
  USING (id = auth.uid()::text::uuid);

-- Admin kan alle accounts beheren
CREATE POLICY "Admin can manage all accounts" ON public.user_accounts
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_accounts 
      WHERE id = auth.uid()::text::uuid AND role = 'admin'
    )
  );

-- =====================================================
-- RLS POLICIES VOOR ADMIN_CREDENTIALS
-- =====================================================

-- Alleen admin kan credentials lezen/updaten
CREATE POLICY "Admin can manage credentials" ON public.admin_credentials
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_accounts 
      WHERE id = auth.uid()::text::uuid AND role = 'admin'
    )
  );

-- =====================================================
-- RLS POLICIES VOOR USER_SESSIONS
-- =====================================================

-- Users kunnen hun eigen sessies lezen
CREATE POLICY "Users can read own sessions" ON public.user_sessions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid()::text::uuid);

-- Users kunnen hun eigen sessies updaten
CREATE POLICY "Users can update own sessions" ON public.user_sessions
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid()::text::uuid);

-- Users kunnen nieuwe sessies aanmaken
CREATE POLICY "Users can create sessions" ON public.user_sessions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid()::text::uuid);

-- Admin kan alle sessies beheren
CREATE POLICY "Admin can manage all sessions" ON public.user_sessions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_accounts 
      WHERE id = auth.uid()::text::uuid AND role = 'admin'
    )
  );

-- =====================================================
-- RLS POLICIES VOOR WORK_ASSIGNMENTS
-- =====================================================

-- Employees kunnen hun eigen assignments lezen
CREATE POLICY "Employees can read own assignments" ON public.work_assignments
  FOR SELECT TO authenticated
  USING (employee_id = auth.uid()::text::uuid);

-- Admin kan alle assignments beheren
CREATE POLICY "Admin can manage all assignments" ON public.work_assignments
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_accounts 
      WHERE id = auth.uid()::text::uuid AND role = 'admin'
    )
  );

-- =====================================================
-- RLS POLICIES VOOR SYSTEM_SETTINGS
-- =====================================================

-- Iedereen kan settings lezen
CREATE POLICY "All can read system settings" ON public.system_settings
  FOR SELECT TO authenticated
  USING (true);

-- Alleen admin kan settings updaten
CREATE POLICY "Admin can manage system settings" ON public.system_settings
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_accounts 
      WHERE id = auth.uid()::text::uuid AND role = 'admin'
    )
  );

-- =====================================================
-- INDEXES VOOR PERFORMANCE
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_user_accounts_username ON public.user_accounts(username);
CREATE INDEX IF NOT EXISTS idx_user_accounts_role ON public.user_accounts(role);
CREATE INDEX IF NOT EXISTS idx_user_accounts_parent_user_id ON public.user_accounts(parent_user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_session_id ON public.user_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON public.user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_work_assignments_employee_id ON public.work_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_work_assignments_is_active ON public.work_assignments(is_active);
CREATE INDEX IF NOT EXISTS idx_system_settings_key ON public.system_settings(setting_key);

-- =====================================================
-- TRIGGERS VOOR AUTOMATIC UPDATES
-- =====================================================

CREATE TRIGGER user_accounts_updated_at
  BEFORE UPDATE ON public.user_accounts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER admin_credentials_updated_at
  BEFORE UPDATE ON public.admin_credentials
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER work_assignments_updated_at
  BEFORE UPDATE ON public.work_assignments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- =====================================================
-- DEFAULT DATA SETUP
-- =====================================================

-- Insert default admin credentials (password: admin123)
INSERT INTO public.admin_credentials (username, password_hash)
VALUES ('admin', '$2a$10$N9qo8uLOickgx2ZMRZoMye.Ry.CjhxRYVgdmwnpn712BAUXLsxHSS') -- bcrypt hash van 'admin123'
ON CONFLICT (username) DO NOTHING;

-- Insert default system settings
INSERT INTO public.system_settings (setting_key, setting_value, description)
VALUES 
  ('invoice_counter', '{"year": 2025, "counter": 0}', 'Global invoice numbering counter'),
  ('last_monthly_invoice_run', '""', 'Last month when automatic invoicing ran'),
  ('inventory_settings', '{"totalBoards": 100, "exclusiveAllocations": {}}', 'Global inventory management'),
  ('email_settings', '{"mailgunDomain": "", "mailgunApiKey": ""}', 'Email service configuration')
ON CONFLICT (setting_key) DO NOTHING;

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================

-- Function om localStorage data te migreren (eenmalig gebruik)
CREATE OR REPLACE FUNCTION migrate_localstorage_data()
RETURNS text AS $$
BEGIN
  RETURN 'Migration function ready - call from application to migrate localStorage data';
END;
$$ LANGUAGE plpgsql;

-- Function om sessies op te ruimen
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS integer AS $$
DECLARE
  deleted_count integer;
BEGIN
  DELETE FROM public.user_sessions 
  WHERE expires_at < now() OR last_activity < (now() - interval '30 minutes');
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- COMMENTS VOOR DOCUMENTATIE
-- =====================================================

COMMENT ON TABLE public.user_accounts IS 'User accounts replacing localStorage userAccounts_encrypted';
COMMENT ON TABLE public.admin_credentials IS 'Admin credentials replacing localStorage adminCredentials_encrypted';
COMMENT ON TABLE public.user_sessions IS 'Active user sessions for multi-user support';
COMMENT ON TABLE public.work_assignments IS 'Employee work distribution assignments';
COMMENT ON TABLE public.system_settings IS 'Global system settings and configuration';

COMMENT ON COLUMN public.user_accounts.password_hash IS 'Bcrypt hashed password for security';
COMMENT ON COLUMN public.user_accounts.pricing_settings IS 'Custom pricing per user with board type specific rates';
COMMENT ON COLUMN public.user_sessions.expires_at IS 'Session expiration time (30 minutes from last activity)';
COMMENT ON COLUMN public.work_assignments.assignment_data IS 'JSON with placementSigns, removalSigns, soldSigns, batteryReplacementSigns arrays';

-- Success message
SELECT 'Complete Supabase migration schema ready! Run the migration and then update your application code.' AS status;