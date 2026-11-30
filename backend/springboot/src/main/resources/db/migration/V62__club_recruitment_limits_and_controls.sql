-- V62: Club recruitment round controls (require open form, per-round quota, per-applicant attempt limits)

ALTER TABLE club_application_forms
    ADD COLUMN IF NOT EXISTS max_applications INTEGER NULL
        CHECK (max_applications IS NULL OR (max_applications >= 1 AND max_applications <= 10000)),
    ADD COLUMN IF NOT EXISTS max_submissions_per_applicant INTEGER NOT NULL DEFAULT 1
        CHECK (max_submissions_per_applicant >= 0 AND max_submissions_per_applicant <= 20);

ALTER TABLE clubs
    ADD COLUMN IF NOT EXISTS require_open_recruitment_form BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS max_applications_per_applicant INTEGER NULL
        CHECK (max_applications_per_applicant IS NULL OR (max_applications_per_applicant >= 1 AND max_applications_per_applicant <= 20));
