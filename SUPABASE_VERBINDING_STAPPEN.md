# Supabase Verbinding Instellen - Stap voor Stap

## Stap 1: Haal je Supabase credentials op

1. Ga naar [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. Log in met je account
3. Selecteer je bestaande project
4. Ga naar **Settings** → **API** (in de linker sidebar)
5. Je ziet nu je project credentials:

### Project URL
- Kopieer de **Project URL** (bijv. `https://abcdefghijklmnop.supabase.co`)
- Plak deze in het `.env` bestand bij `VITE_SUPABASE_URL=`

### API Keys
- Kopieer de **anon public** key (lange string die begint met `eyJ...`)
- Plak deze in het `.env` bestand bij `VITE_SUPABASE_ANON_KEY=`

- Kopieer de **service_role** key (andere lange string die begint met `eyJ...`)
- Plak deze in het `.env` bestand bij `VITE_SUPABASE_SERVICE_ROLE_KEY=`

## Stap 2: Controleer je .env bestand

Je `.env` bestand zou er zo uit moeten zien:

```
VITE_SUPABASE_URL=https://jouwprojectid.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6...
VITE_SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6...
```

## Stap 3: Installeer het database schema

1. Ga naar je Supabase Dashboard
2. Ga naar **SQL Editor** (in de linker sidebar)
3. Klik op **New query**
4. Kopieer de volledige inhoud van `supabase/migrations/20250706094719_lingering_sunset.sql`
5. Plak deze in de SQL Editor
6. Klik op **Run** om het schema te installeren

## Stap 4: Configureer Storage (voor afbeeldingen)

1. Ga naar **Storage** in je Supabase Dashboard
2. Klik op **Create a new bucket**
3. Naam: `images`
4. Zet **Public bucket** aan
5. File size limit: `10485760` (10MB)
6. Allowed MIME types: `image/jpeg,image/jpg,image/png,image/gif,image/webp`

## Stap 5: Test de verbinding

1. Herstart de development server (stop en start `npm run dev` opnieuw)
2. Ga naar `/bordbeheer` in je browser
3. Probeer in te loggen met: `admin` / `admin123`
4. Als alles werkt, zie je het dashboard zonder foutmeldingen

## Troubleshooting

### Fout: "Missing Supabase environment variables"
- Controleer of je `.env` bestand in de root van je project staat
- Controleer of alle drie de variabelen zijn ingevuld
- Herstart de development server

### Fout: "Invalid Supabase URL format"
- Zorg dat je URL geen trailing slash heeft
- Format moet zijn: `https://projectid.supabase.co`

### Fout: "Supabase connection test failed"
- Controleer of je API keys correct zijn gekopieerd
- Controleer of je project actief is in Supabase
- Probeer de keys opnieuw te kopiëren

### Storage upload fouten
- Zorg dat de `images` bucket bestaat en public is
- Voer de storage policies SQL uit (zie stap 3)

## Hulp nodig?

Als je problemen hebt, stuur dan:
1. De exacte foutmelding die je ziet
2. Screenshot van je Supabase API settings
3. Bevestiging dat je het database schema hebt uitgevoerd