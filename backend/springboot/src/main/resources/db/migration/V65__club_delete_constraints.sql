-- Allow safe permanent deletion of a club by System Admin while preserving append-only audit history.
-- Mirror V17's user-deletion pattern: drop restricting FKs on immutable audit tables and cascade/nullify operational rows.

ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS audit_logs_club_id_fkey;
ALTER TABLE permission_audit_logs DROP CONSTRAINT IF EXISTS permission_audit_logs_club_id_fkey;
ALTER TABLE permission_audit_logs DROP CONSTRAINT IF EXISTS permission_audit_logs_department_id_fkey;

ALTER TABLE chat_channels DROP CONSTRAINT IF EXISTS chat_channels_club_id_fkey;
ALTER TABLE chat_channels
    ADD CONSTRAINT chat_channels_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE chat_channels DROP CONSTRAINT IF EXISTS chat_channels_department_id_fkey;
ALTER TABLE chat_channels
    ADD CONSTRAINT chat_channels_department_id_fkey
        FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL;

ALTER TABLE club_applications DROP CONSTRAINT IF EXISTS club_applications_club_id_fkey;
ALTER TABLE club_applications
    ADD CONSTRAINT club_applications_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE departments DROP CONSTRAINT IF EXISTS departments_club_id_fkey;
ALTER TABLE departments
    ADD CONSTRAINT departments_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_club_id_fkey;
ALTER TABLE documents
    ADD CONSTRAINT documents_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_department_id_fkey;
ALTER TABLE documents
    ADD CONSTRAINT documents_department_id_fkey
        FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL;

ALTER TABLE event_certificates DROP CONSTRAINT IF EXISTS event_certificates_club_id_fkey;
ALTER TABLE event_certificates
    ADD CONSTRAINT event_certificates_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_club_id_fkey;
ALTER TABLE events
    ADD CONSTRAINT events_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_department_id_fkey;
ALTER TABLE events
    ADD CONSTRAINT events_department_id_fkey
        FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL;

ALTER TABLE memberships DROP CONSTRAINT IF EXISTS memberships_club_id_fkey;
ALTER TABLE memberships
    ADD CONSTRAINT memberships_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_club_id_fkey;
ALTER TABLE tasks
    ADD CONSTRAINT tasks_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_department_id_fkey;
ALTER TABLE tasks
    ADD CONSTRAINT tasks_department_id_fkey
        FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL;

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_parent_task_id_fkey;
ALTER TABLE tasks
    ADD CONSTRAINT tasks_parent_task_id_fkey
        FOREIGN KEY (parent_task_id) REFERENCES tasks (id) ON DELETE CASCADE;

ALTER TABLE user_roles DROP CONSTRAINT IF EXISTS user_roles_club_id_fkey;
ALTER TABLE user_roles
    ADD CONSTRAINT user_roles_club_id_fkey
        FOREIGN KEY (club_id) REFERENCES clubs (id) ON DELETE CASCADE;

ALTER TABLE user_roles DROP CONSTRAINT IF EXISTS user_roles_department_id_fkey;
ALTER TABLE user_roles
    ADD CONSTRAINT user_roles_department_id_fkey
        FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE CASCADE;
