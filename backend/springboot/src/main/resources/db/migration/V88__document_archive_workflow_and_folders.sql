-- V88: Youth Union Document Management & Archive Workflow (Folders, Academic Term, Approval Workflow)
ALTER TABLE documents
    ADD COLUMN academic_term VARCHAR(16),
    ADD COLUMN folder_path VARCHAR(255),
    ADD COLUMN approval_status VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN document_number VARCHAR(64),
    ADD COLUMN approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN approved_at TIMESTAMPTZ,
    ADD COLUMN review_note TEXT;

ALTER TABLE documents
    ADD CONSTRAINT ck_documents_approval_status
        CHECK (approval_status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REVISION_REQUESTED'));

CREATE INDEX idx_documents_folder_term
    ON documents (scope, club_id, academic_term, folder_path)
    WHERE deleted = false;

CREATE INDEX idx_documents_approval_status
    ON documents (approval_status, scope, club_id)
    WHERE deleted = false;

CREATE INDEX idx_documents_approved_by
    ON documents (approved_by)
    WHERE approved_by IS NOT NULL;
