/*
  # Fix RLS policies for inventory management
  
  Since the application uses localStorage-based authentication instead of Supabase auth,
  we need to temporarily disable RLS for inventory tables or create more permissive policies.
  
  This is a temporary solution until proper Supabase authentication is implemented.
*/

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admin can read inventory settings" ON public.inventory_settings;
DROP POLICY IF EXISTS "Admin can update inventory settings" ON public.inventory_settings;
DROP POLICY IF EXISTS "Admin can insert inventory settings" ON public.inventory_settings;
DROP POLICY IF EXISTS "Admin can manage allocations" ON public.user_allocations;

-- Create more permissive policies for authenticated users
-- Note: This is less secure but works with the current localStorage auth system

CREATE POLICY "Allow authenticated inventory settings read" ON public.inventory_settings
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated inventory settings update" ON public.inventory_settings
  FOR UPDATE TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated inventory settings insert" ON public.inventory_settings
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated inventory settings delete" ON public.inventory_settings
  FOR DELETE TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated user allocations management" ON public.user_allocations
  FOR ALL TO authenticated
  USING (true)
  WITH CHECK (true);

-- Add comment explaining the temporary nature of these policies
COMMENT ON POLICY "Allow authenticated inventory settings read" ON public.inventory_settings IS 'Temporary permissive policy - should be restricted to admin role when Supabase auth is implemented';
COMMENT ON POLICY "Allow authenticated user allocations management" ON public.user_allocations IS 'Temporary permissive policy - should be restricted to admin role when Supabase auth is implemented';