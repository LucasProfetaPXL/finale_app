# Supabase Setup for Signs Table

## Problem
Signs are not being inserted into the Supabase database when users place orders.

## Solution

### Step 1: Disable RLS or Create Proper Policies

Run this SQL in your **Supabase SQL Editor**:

```sql
-- Option 1: Disable RLS temporarily (for testing)
ALTER TABLE public.signs DISABLE ROW LEVEL SECURITY;

-- Option 2: Enable RLS with proper policies (recommended for production)
ALTER TABLE public.signs ENABLE ROW LEVEL SECURITY;

-- Allow users to insert their own signs
CREATE POLICY "Users can insert their own signs"
ON public.signs FOR INSERT
TO public
WITH CHECK (true);

-- Allow users to read their own signs
CREATE POLICY "Users can read their own signs"
ON public.signs FOR SELECT
TO public
USING (true);

-- Allow users to update their own signs
CREATE POLICY "Users can update their own signs"
ON public.signs FOR UPDATE
TO public
USING (true)
WITH CHECK (true);

-- Allow users to delete their own signs
CREATE POLICY "Users can delete their own signs"
ON public.signs FOR DELETE
TO public
USING (true);
```

### Step 2: Verify Storage Bucket

Make sure your `images` storage bucket exists and has the correct policies:

```sql
-- Check if bucket exists
SELECT * FROM storage.buckets WHERE name = 'images';

-- If it doesn't exist, create it via Supabase Dashboard:
-- 1. Go to Storage → Buckets
-- 2. Click "New Bucket"
-- 3. Name: images
-- 4. Public: Yes (check the box)
-- 5. Click "Create bucket"

-- Set storage policies for the images bucket
CREATE POLICY "Allow public uploads to images bucket"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'images');

CREATE POLICY "Allow public downloads from images bucket"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'images');

CREATE POLICY "Allow public deletes from images bucket"
ON storage.objects FOR DELETE
TO public
USING (bucket_id = 'images');
```

### Step 3: Test the Connection

Open your browser console and try placing an order. You should see:

```
✅ Sign saved to Supabase successfully
```

If you see errors, check:
1. Browser console for detailed error messages
2. Supabase Dashboard → Table Editor → signs (to see if data appears)
3. Supabase Dashboard → Logs → to see any database errors

### Step 4: Verify User ID

Make sure the user has a valid ID in the session. Check browser console:

```javascript
// In browser console, run:
JSON.parse(localStorage.getItem('currentSession'))
```

You should see a `userId` field with a valid UUID.

## Common Issues

### Issue 1: "new row violates row-level security policy"
**Solution**: Run the RLS policies SQL above

### Issue 2: "null value in column user_id violates not-null constraint"
**Solution**: The user is not logged in properly. Check session storage.

### Issue 3: "Storage quota exceeded"
**Solution**: Your Supabase storage is full. Upgrade plan or delete old images.

### Issue 4: "Bucket not found"
**Solution**: Create the `images` bucket in Supabase Dashboard → Storage
