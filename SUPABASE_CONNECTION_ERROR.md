# Supabase Connection Error

## Problem
The application cannot connect to your Supabase database. Error: "Failed to fetch"

## Root Cause
The Supabase project URL `https://rifanfipmjsplylrtmfr.supabase.co` cannot be reached. This typically means:

1. **Project Paused**: Your Supabase project may be paused due to inactivity (free tier projects pause after 1 week of inactivity)
2. **Project Deleted**: The project no longer exists
3. **Network/DNS Issue**: Temporary connectivity problem
4. **Invalid Credentials**: The project URL or API keys are incorrect

## How to Fix

### Option 1: Restore Your Existing Project
1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Check if your project appears as "Paused"
3. Click on the project and select "Restore Project"
4. Wait a few minutes for the project to become active
5. Reload your application

### Option 2: Create a New Supabase Project
If your project is deleted or cannot be restored:

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Click "New Project"
3. Fill in project details:
   - Name: Choose a descriptive name
   - Database Password: Create a strong password (save it!)
   - Region: Choose closest to your location
4. Wait for project creation (2-3 minutes)
5. Once created, go to Settings → API
6. Copy your project credentials:
   - Project URL (looks like: `https://xxxxx.supabase.co`)
   - Anon/public key
   - Service role key

### Option 3: Update Environment Variables

After getting your Supabase credentials:

1. Open `.env` file in the project root
2. Update the following values:
   ```
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```
3. Save the file
4. Restart the development server

### Option 4: Run Database Migrations

After connecting to a new Supabase project, you need to set up the database schema:

1. Go to your Supabase Dashboard → SQL Editor
2. Open the migration files in the `supabase/migrations/` folder
3. Run each migration file in order (by date)
4. Start with `20250605135245_emerald_spring.sql` and work forward

The key migrations create:
- Users table
- Signs table
- Invoices table
- Storage buckets and policies

## Current Status

The application has been updated to:
- Test the Supabase connection on startup
- Display clear error messages when connection fails
- Handle connection failures gracefully
- Start with empty data if Supabase is unavailable

## What Happens Now

When the application starts:
1. It tests the connection to Supabase
2. If successful: Shows "Connected to Supabase" message and loads data
3. If failed: Shows error message and starts with empty data

You can still use the application, but **no data will persist** until Supabase is connected.

## Next Steps

1. **Immediate**: Check if your Supabase project is paused and restore it
2. **If restored**: Reload the application
3. **If deleted**: Create a new project and update credentials
4. **After connecting**: Run the database migrations

## Need Help?

Check the following files for more details:
- `SUPABASE_VERBINDING_STAPPEN.md` - Connection setup guide
- `SUPABASE_MIGRATIE_INSTRUCTIES.md` - Migration instructions
- `SUPABASE_HANDMATIGE_SETUP.md` - Manual setup guide
