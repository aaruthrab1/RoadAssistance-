# RoadSOS Schema Report

Generated from a full scan of `src/**/*.js` and `src/**/*.jsx`.  
Canonical SQL: **`supabase/FULL_SCHEMA.sql`** (paste into Supabase SQL Editor on a fresh project).

---

## Tables found in code (6)

| Table | Files |
|---|---|
| `profiles` | `AuthContext.jsx`, `AuthCallback.jsx`, `Medical.jsx`, `trustedContactsUtils.js` |
| `health_records` | `healthRecordsWrite.js`, `Medical.jsx`, `Home.jsx`, `setupSync.js` |
| `trusted_contacts` | `setupSync.js`, `trustedContactsUtils.js`, `TrustedCircle.jsx`, `Community.jsx` |
| `documents` | `Documents.jsx`, `Home.jsx` |
| `emergency_requests` | `SOS.jsx`, `Home.jsx`, `Profile.jsx` |
| `community_reports` | `communityReports.js`, `Community.jsx`, `OsmMap.jsx` |

**Storage bucket:** `documents` (`Documents.jsx` upload/read)

No other Supabase tables are referenced in application code.

---

## Naming convention (chosen)

Each table has **one canonical column name** per field. Duplicate/legacy names were removed from writes.

| Domain | Table | Canonical columns |
|---|---|---|
| Profile medical fallback | `profiles` | `medical_conditions`, `current_medication` |
| Medical ID record | `health_records` | `conditions`, `medications`, `emergency_notes` |
| Insurance expiry | `profiles` | `insurance_expiry_date` |
| Roadside help | `profiles` | `roadside_assistance_number` |
| Emergency contact relation | `profiles` | `emergency_contact_relation` |
| Vehicle model | `profiles` | `vehicle_model` |
| SOS type | `emergency_requests` | `emergency_type` |
| Community report type | `community_reports` | `report_type` |
| Document category | `documents` | `doc_type` |

**Cross-table medical mapping** (intentional): Setup/Profile forms use `medical_conditions` / `current_medication` on `profiles`. The Medical ID page uses `conditions` / `medications` / `emergency_notes` on `health_records`. `mergeMedicalData()` in `medicalUtils.js` bridges the two at read time; Medical save writes both tables.

---

## Per-table detail

### `profiles`

**Columns required by code**

`id`, `full_name`, `email`, `phone`, `blood_group`, `gender`, `date_of_birth`, `home_city`, `has_vehicle`, `vehicle_type`, `vehicle_model`, `vehicle_number`, `fuel_type`, `insurance_provider`, `policy_number`, `insurance_expiry_date`, `claim_helpline`, `roadside_assistance_number`, `emergency_contact_name`, `emergency_contact_phone`, `emergency_contact_relation`, `allergies`, `medical_conditions`, `current_medication`, `allow_location_sharing`, `allow_emergency_alert`, `preferred_contact_method`, `theme_preference`, `profile_completed`, `setup_complete`, `created_at`, `updated_at`

**Constraints**

- PK: `id`
- FK: `id` → `auth.users(id)` ON DELETE CASCADE
- Upsert: `onConflict: 'id'` (`AuthContext.jsx`)

**Policies**

- `Users manage own profile` — ALL, `auth.uid() = id` (USING + WITH CHECK)

**Trigger**

- `handle_new_user()` — inserts `(id, email, full_name, phone)` on `auth.users` INSERT

---

### `health_records`

**Columns required by code**

`user_id`, `blood_group`, `allergies`, `conditions`, `medications`, `emergency_notes`, `emergency_doctor_name`, `emergency_doctor_phone`, `updated_at`

**Constraints**

- PK: `user_id` (one row per user; update/insert pattern in `healthRecordsWrite.js`)
- FK: `user_id` → `auth.users(id)` ON DELETE CASCADE

**Policies**

- `Users manage own health records` — ALL, `auth.uid() = user_id`

---

### `trusted_contacts`

**Columns required by code**

`id`, `user_id`, `name`, `phone`, `relationship`, `is_primary`, `created_at`

**Constraints**

- PK: `id` (default `gen_random_uuid()`)
- FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- Index: `(user_id)`, `(user_id, is_primary)`

**Policies**

- `Users manage own trusted contacts` — ALL, `auth.uid() = user_id`

---

### `documents`

**Columns required by code**

`id`, `user_id`, `name`, `doc_type`, `file_url`, `file_path`, `created_at`

**Constraints**

- PK: `id`
- FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- Index: `(user_id)`, `(user_id, created_at DESC)`

**Policies**

- `Users manage own documents` — ALL, `auth.uid() = user_id`

**Storage**

- Bucket: `documents` (private)
- Path: `{user_id}/{timestamp}_{filename}`
- Policies: insert / select / delete where folder[1] = `auth.uid()::text`

---

### `emergency_requests`

**Columns required by code**

`id`, `user_id`, `emergency_type`, `severity`, `note`, `latitude`, `longitude`, `status`, `created_at`

**Constraints**

- PK: `id`
- FK: `user_id` → `auth.users(id)` ON DELETE CASCADE
- Index: `(user_id)`, `(user_id, created_at DESC)`

**Policies**

- `Users insert own emergencies` — INSERT, `auth.uid() = user_id`
- `Users read own emergencies` — SELECT, `auth.uid() = user_id`

---

### `community_reports`

**Columns required by code**

`id`, `user_id`, `report_type`, `title`, `description`, `latitude`, `longitude`, `status`, `created_at`

**Constraints**

- PK: `id`
- FK: `user_id` → `auth.users(id)` ON DELETE SET NULL
- Index: `(created_at DESC)`, `(status)`

**Policies**

- `Users can insert reports` — INSERT, `auth.uid() = user_id`
- `Authenticated read community reports` — SELECT, `auth.uid() IS NOT NULL`

---

## Removed duplicate / legacy column names

These were previously written or read in code but are **not** in `FULL_SCHEMA.sql`:

| Removed | Replaced by | Was used in |
|---|---|---|
| `insurance_expiry` | `insurance_expiry_date` | `profileUtils.js`, `Insurance.jsx` |
| `roadside_assistance` | `roadside_assistance_number` | `profileUtils.js`, `claimStorage.js` |
| `vehicle_brand_model` | `vehicle_model` | `profileUtils.js`, `Home.jsx` |
| `emergency_contact_relationship` | `emergency_contact_relation` | `profileUtils.js` |
| `type` (emergency_requests) | `emergency_type` | `sosHelpers.js`, `Home.jsx`, `Profile.jsx` |
| `issue_type` (community_reports) | `report_type` | `communityReports.js`, `OsmMap.jsx` |
| `type` (documents) | `doc_type` | `Documents.jsx` |
| `notes` (health_records) | `emergency_notes` | `medicalUtils.js` |

---

## Code changes applied

| File | Change |
|---|---|
| `src/lib/profileUtils.js` | Write only `insurance_expiry_date`, `roadside_assistance_number`; remove legacy read fallbacks |
| `src/lib/medicalUtils.js` | Health payload uses `conditions`, `medications`, `emergency_notes` only |
| `src/lib/sosHelpers.js` | Removed duplicate `type` from SOS insert payload |
| `src/lib/communityReports.js` | Write/read `report_type` only |
| `src/lib/supabaseWrite.js` | Updated `DB_COLUMNS`; error points to `FULL_SCHEMA.sql` |
| `src/pages/Home.jsx` | `emergency_type`, `vehicle_model` only |
| `src/pages/Insurance.jsx` | Form field `insurance_expiry_date` |
| `src/pages/Documents.jsx` | Display `doc_type` only |
| `src/pages/Profile.jsx` | Display `emergency_type` only |
| `src/components/OsmMap.jsx` | Map pins use `report_type` |
| `src/lib/claimStorage.js` | `roadside_assistance_number` in policy text |

---

## How to apply

1. Open **Supabase → SQL Editor**
2. Paste and run **`supabase/FULL_SCHEMA.sql`**
3. Confirm six tables exist and verification queries return expected columns
4. Hard refresh the app

If migrating an **existing** database with old duplicate columns, those columns can remain (harmless) or be dropped manually after confirming data was migrated to canonical names.
