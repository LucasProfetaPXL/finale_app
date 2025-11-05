# Supabase Handmatige Setup - Bolt Workaround

## Probleem
De "Connect to Supabase" knop in Bolt werkt niet en geeft de fout: "Something went wrong while setting up Supabase"

## Oplossing: Handmatige Configuratie

### Stap 1: Haal je Supabase credentials op

1. Ga naar [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. Selecteer je project
3. Ga naar **Settings** → **API**
4. Kopieer de volgende waarden:
   - **Project URL** (bijv. `https://abcdefghijklmnop.supabase.co`)
   - **anon public** key (lange string die begint met `eyJ...`)
   - **service_role** key (andere lange string die begint met `eyJ...`)

### Stap 2: Configureer de credentials in de code

Open het bestand `src/lib/supabase.ts` en vervang de placeholder waarden:

```typescript
// Vervang deze regels:
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'YOUR_SUPABASE_URL_HERE';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY_HERE';
const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY || 'YOUR_SUPABASE_SERVICE_ROLE_KEY_HERE';

// Met je echte waarden:
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://jouwprojectid.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
```

### Stap 3: Installeer het database schema

1. Ga naar je Supabase Dashboard
2. Ga naar **SQL Editor**
3. Klik op **New query**
4. Kopieer de volledige inhoud van `supabase/migrations/20250706094719_lingering_sunset.sql`
5. Plak deze in de SQL Editor
6. Klik op **Run**

### Stap 4: Configureer Storage

1. Ga naar **Storage** in je Supabase Dashboard
2. Als er geen `images` bucket is:
   - Klik **Create a new bucket**
   - Naam: `images`
   - Zet **Public bucket** aan
   - File size limit: `10485760` (10MB)
3. Ga naar **Storage** → **Policies**
4. Zorg dat er policies zijn voor de `images` bucket (deze worden automatisch aangemaakt door het SQL script)

### Stap 5: Test de verbinding

1. Herstart de development server
2. Open de browser console (F12)
3. Ga naar `/bordbeheer`
4. Kijk naar de console output voor verbindingstests

### Waarom deze aanpak?

Bolt's automatische Supabase integratie heeft soms problemen met bestaande projecten of specifieke account configuraties. Door de credentials direct in de code te zetten (als fallback), omzeilen we Bolt's integratie en maken we een directe verbinding.

### Veiligheid

Voor productie zou je de credentials in environment variabelen willen houden, maar voor development in Bolt is het veilig om ze direct in de code te zetten omdat:
- Bolt draait in een geïsoleerde omgeving
- De code wordt niet gedeeld tenzij je dat expliciet doet
- Het is alleen voor development/testing doeleinden