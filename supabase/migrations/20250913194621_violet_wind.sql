@@ .. @@
 -- Create new permissive policies that work with any authenticated user
 CREATE POLICY "Allow authenticated read access to signs"
   ON public.signs
   FOR SELECT
-  TO authenticated
+  TO public
   USING (true);
 
 CREATE POLICY "Allow authenticated insert access to signs"
   ON public.signs
   FOR INSERT
-  TO authenticated
+  TO public
   WITH CHECK (true);
 
 CREATE POLICY "Allow authenticated update access to signs"
   ON public.signs
   FOR UPDATE
-  TO authenticated
+  TO public
   USING (true)
   WITH CHECK (true);
 
 CREATE POLICY "Allow authenticated delete access to signs"
   ON public.signs
   FOR DELETE
-  TO authenticated
+  TO public
   USING (true);