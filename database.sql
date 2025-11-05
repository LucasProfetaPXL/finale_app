-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.images (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  url text NOT NULL,
  description text,
  user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  file_size bigint,
  mime_type text,
  bucket_id text DEFAULT 'images'::text,
  object_path text,
  CONSTRAINT images_pkey PRIMARY KEY (id),
  CONSTRAINT images_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.inventory_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  total_boards integer NOT NULL DEFAULT 100,
  updated_at timestamp with time zone DEFAULT now(),
  updated_by uuid,
  CONSTRAINT inventory_settings_pkey PRIMARY KEY (id),
  CONSTRAINT inventory_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id)
);
CREATE TABLE public.invoices (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  user_id uuid,
  billing_details jsonb DEFAULT '{}'::jsonb,
  amount numeric NOT NULL DEFAULT 0,
  total_amount_due numeric NOT NULL DEFAULT 0,
  status text DEFAULT 'unpaid'::text CHECK (status = ANY (ARRAY['unpaid'::text, 'paid'::text])),
  reminder_status text DEFAULT 'none'::text CHECK (reminder_status = ANY (ARRAY['none'::text, 'first'::text, 'second'::text, 'final'::text])),
  days integer DEFAULT 0,
  sign_details jsonb DEFAULT '{}'::jsonb,
  pricing_used jsonb DEFAULT '{}'::jsonb,
  invoice_period text,
  invoice_period_start date,
  invoice_period_end date,
  first_reminder_sent timestamp with time zone,
  waiting_period_end timestamp with time zone,
  interest_start_date timestamp with time zone,
  total_interest numeric DEFAULT 0,
  forfaitary_compensation numeric DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT invoices_pkey PRIMARY KEY (id),
  CONSTRAINT invoices_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.signs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  company_name text NOT NULL,
  address text NOT NULL,
  lat double precision,
  lng double precision,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'placed'::text, 'removal-requested'::text, 'removal-confirmed'::text, 'removed'::text, 'trashed'::text, 'deleted'::text])),
  board_type text NOT NULL CHECK (board_type = ANY (ARRAY['lichtbord-batterij'::text, 'lichtbord-kabel'::text, 'zomerbord'::text])),
  image_url text,
  placement_details jsonb DEFAULT '{}'::jsonb,
  proof_images jsonb DEFAULT '{}'::jsonb,
  sold_status text DEFAULT 'none'::text CHECK (sold_status = ANY (ARRAY['none'::text, 'requested'::text, 'confirmed'::text, 'placed'::text])),
  battery_replacement_requested boolean DEFAULT false,
  invoiced_periods jsonb DEFAULT '[]'::jsonb,
  status_history jsonb DEFAULT '[]'::jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  placed_at timestamp with time zone,
  removal_requested_at timestamp with time zone,
  trashed_at timestamp with time zone,
  CONSTRAINT signs_pkey PRIMARY KEY (id),
  CONSTRAINT signs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.system_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value text NOT NULL,
  description text,
  updated_at timestamp with time zone DEFAULT now(),
  updated_by uuid,
  CONSTRAINT system_settings_pkey PRIMARY KEY (id),
  CONSTRAINT system_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id)
);
CREATE TABLE public.user_allocations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  exclusive_allocation integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_allocations_pkey PRIMARY KEY (id),
  CONSTRAINT user_allocations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  username text NOT NULL UNIQUE,
  company_name text,
  role text NOT NULL CHECK (role = ANY (ARRAY['admin'::text, 'user'::text, 'employee'::text])),
  pricing_settings jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  last_login timestamp with time zone,
  CONSTRAINT users_pkey PRIMARY KEY (id)
);
CREATE TABLE public.work_assignments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  employee_id uuid,
  sign_id uuid,
  task_type text NOT NULL CHECK (task_type = ANY (ARRAY['place'::text, 'remove'::text, 'sold_sign'::text, 'battery_change'::text])),
  status text DEFAULT 'assigned'::text CHECK (status = ANY (ARRAY['assigned'::text, 'in_progress'::text, 'completed'::text])),
  assigned_at timestamp with time zone DEFAULT now(),
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  proof_images jsonb DEFAULT '{}'::jsonb,
  notes text,
  CONSTRAINT work_assignments_pkey PRIMARY KEY (id),
  CONSTRAINT work_assignments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.users(id),
  CONSTRAINT work_assignments_sign_id_fkey FOREIGN KEY (sign_id) REFERENCES public.signs(id)
);