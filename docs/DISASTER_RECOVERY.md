# Flowpilot Disaster Recovery & Backup Runbook

## 1. Database Backups & Point-in-Time Recovery (Supabase)
- **Automated Daily Backups**: Enabled in **Supabase Dashboard → Database → Backups**.
- **Point-in-Time Recovery (PITR)**: Enable PITR in Supabase Project Settings for sub-minute recovery.
- **Manual Logical Backup**:
  ```bash
  pg_dump --no-owner --no-privileges "$DB_URL" > flowpilot_backup_$(date +%F).sql
  ```
- **Restore**:
  ```bash
  psql "$DB_URL" < flowpilot_backup_YYYY-MM-DD.sql
  ```
  Flyway (`V1__baseline.sql` through `V4__add_optimistic_locking_version.sql`) tracks schema state in `flyway_schema_history`.

## 2. Attachment Storage Recovery (Supabase Storage)
- Scrum attachments are stored in the private `flowpilot-attachments` bucket via `S3Client` (`ScrumFileStore.java`).
- Enable **Object Versioning** on the bucket in Supabase Storage if accidental-delete recovery is required.

## 3. Application Redeploy (Render + Vercel)
- **Backend (Render)**: Redeploy from `main`; verify `/api/health` returns `{"status":"UP"}`.
- **Frontend (Vercel)**: Redeploy from `main` with `VITE_API_BASE_URL` pointing to the Render backend.
