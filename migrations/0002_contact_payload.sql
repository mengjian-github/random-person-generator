-- Contact messages: give each row the id, path and payload shape the site's
-- QA/repair contract looks for, keeping the original columns.
ALTER TABLE shipsite_contact_messages ADD COLUMN msg_id TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN payload TEXT;
