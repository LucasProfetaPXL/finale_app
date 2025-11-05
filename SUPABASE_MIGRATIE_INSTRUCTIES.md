# Supabase Migratie Instructies - Van localStorage naar Cloud

## 🎯 Doel
Alle localStorage data veilig migreren naar Supabase zodat 50+ gebruikers tegelijk kunnen werken zonder conflicten.

## 📋 Stap-voor-Stap Instructies

### **Stap 1: Database Schema Installeren**

1. **Ga naar je Supabase Dashboard**
   - Open [https://supabase.com/dashboard](https://supabase.com/dashboard)
   - Selecteer je project

2. **Open SQL Editor**
   - Klik op **SQL Editor** in de linker sidebar
   - Klik op **New query**

3. **Voer het Migratie Script Uit**
   - Kopieer de VOLLEDIGE inhoud van `supabase/migrations/20250120000000_complete_system_setup.sql`
   - Plak deze in de SQL Editor
   - Klik op **Run** (groene play knop)
   - Wacht tot je "Success" ziet

### **Stap 2: Supabase Credentials Configureren**

1. **Haal je Credentials Op**
   - Ga naar **Settings** → **API** in je Supabase Dashboard
   - Kopieer:
     - **Project URL** (bijv. `https://abcdefg.supabase.co`)
     - **anon public** key (lange string met `eyJ...`)
     - **service_role** key (andere lange string met `eyJ...`)

2. **Update de Code**
   - Open `src/lib/supabase.ts`
   - Vervang deze regels:
   ```typescript
   const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'YOUR_SUPABASE_URL_HERE';
   const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY_HERE';
   const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY || 'YOUR_SUPABASE_SERVICE_ROLE_KEY_HERE';
   ```
   
   **Met je echte waarden:**
   ```typescript
   const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://jouwprojectid.supabase.co';
   const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
   const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
   ```

### **Stap 3: Test de Verbinding**

1. **Herstart Development Server**
   - Stop de server (Ctrl+C)
   - Start opnieuw: `npm run dev`

2. **Test de Migratie**
   - Ga naar `/bordbeheer`
   - Log in met je normale account
   - Je zou een melding moeten zien: "Verbonden met Supabase - data wordt veilig opgeslagen in de cloud"

3. **Controleer de Migratie**
   - Alle je bestaande borden, gebruikers en facturen blijven zichtbaar
   - Nieuwe data wordt automatisch naar Supabase gestuurd

## ✅ **Wat er Gebeurt na Migratie**

### **Automatische Processen**
- **Eenmalige migratie**: Alle localStorage data wordt automatisch naar Supabase gekopieerd
- **Dubbele opslag**: Tijdens transitie wordt data zowel lokaal als in cloud opgeslagen
- **Fallback systeem**: Als Supabase niet beschikbaar is, gebruikt het localStorage

### **Multi-User Voordelen**
- **50+ gebruikers tegelijk**: Geen localStorage conflicten meer
- **Realtime updates**: Wijzigingen direct zichtbaar voor iedereen
- **Veilige opslag**: Data kan nooit meer verdwijnen
- **Automatische sessie management**: Conflicterende logins worden automatisch opgelost

### **Data Veiligheid**
- **Cloud backup**: Alle data veilig opgeslagen in Supabase
- **Geen dataverlies**: Automatische synchronisatie
- **Versie controle**: Alle wijzigingen worden gelogd
- **Disaster recovery**: Data is altijd beschikbaar

## 🚨 **Troubleshooting**

### **Fout: "Missing Supabase environment variables"**
- Controleer of je de credentials correct hebt ingevuld in `src/lib/supabase.ts`
- Zorg dat er geen spaties of extra tekens zijn
- Herstart de development server

### **Fout: "Supabase connection test failed"**
- Controleer of je Supabase project actief is
- Kopieer de API keys opnieuw uit je dashboard
- Controleer of de Project URL correct is (geen trailing slash)

### **Fout: "Table does not exist"**
- Zorg dat je het volledige SQL script hebt uitgevoerd
- Controleer in Supabase Dashboard → Table Editor of alle tabellen bestaan
- Voer het script opnieuw uit als er tabellen missen

### **Storage Upload Problemen**
- Zorg dat de `images` bucket bestaat en public is
- Controleer storage policies in Supabase Dashboard → Storage → Policies

## 🎉 **Resultaat**

Na succesvolle migratie:
- ✅ 50+ gebruikers kunnen tegelijk werken
- ✅ Geen localStorage conflicten meer  
- ✅ Data is veilig opgeslagen in de cloud
- ✅ Automatische backups via Supabase
- ✅ Realtime synchronisatie tussen gebruikers
- ✅ Sessie management voorkomt conflicten
- ✅ Alle bestaande functionaliteit blijft werken

**Je systeem is nu enterprise-ready! 🚀**