/*
  # Inventory Management Tables

  1. New Tables
    - `inventory_settings`
      - `id` (uuid, primary key)
      - `total_boards` (integer) - totaal aantal borden in systeem
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
    - `user_allocations`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key) - verwijst naar users tabel
      - `exclusive_allocation` (integer) - exclusieve toewijzing voor deze gebruiker
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on both tables
    - Add policies for admin access only
    - Users can read their own allocation
*/

-- Create inventory_settings table
CREATE TABLE IF NOT EXISTS public.inventory_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  total_boards integer NOT NULL DEFAULT 100,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create user_allocations table
CREATE TABLE IF NOT EXISTS public.user_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  exclusive_allocation integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

-- Enable Row Level Security
ALTER TABLE public.inventory_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_allocations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for inventory_settings (admin only)
CREATE POLICY "Admin can read inventory settings" ON public.inventory_settings
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE users.id = auth.uid() AND users.role = 'admin'
    )
  );

CREATE POLICY "Admin can update inventory settings" ON public.inventory_settings
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE users.id = auth.uid() AND users.role = 'admin'
    )
  );

CREATE POLICY "Admin can insert inventory settings" ON public.inventory_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE users.id = auth.uid() AND users.role = 'admin'
    )
  );

-- RLS Policies for user_allocations
CREATE POLICY "Users can read own allocation" ON public.user_allocations
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admin can read all allocations" ON public.user_allocations
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE users.id = auth.uid() AND users.role = 'admin'
    )
  );

CREATE POLICY "Admin can manage allocations" ON public.user_allocations
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE users.id = auth.uid() AND users.role = 'admin'
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_allocations_user_id ON public.user_allocations(user_id);
CREATE INDEX IF NOT EXISTS idx_inventory_settings_updated_at ON public.inventory_settings(updated_at DESC);

-- Create trigger for updated_at
CREATE TRIGGER inventory_settings_updated_at
  BEFORE UPDATE ON public.inventory_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER user_allocations_updated_at
  BEFORE UPDATE ON public.user_allocations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Insert default inventory settings if none exist
INSERT INTO public.inventory_settings (total_boards)
SELECT 100
WHERE NOT EXISTS (SELECT 1 FROM public.inventory_settings);

-- Add helpful comments
COMMENT ON TABLE public.inventory_settings IS 'Global inventory settings for total boards available';
COMMENT ON TABLE public.user_allocations IS 'Exclusive board allocations per user';
COMMENT ON COLUMN public.user_allocations.exclusive_allocation IS 'Number of boards exclusively allocated to this user (0 = access to shared pool)';