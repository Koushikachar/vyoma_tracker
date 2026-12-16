-- What a booking needs to finish is kept on the order, not in the activity log (a log entry may fail to save).
ALTER TABLE "Order" ADD COLUMN "bookJob" TEXT, ADD COLUMN "labelUrl" TEXT, ADD COLUMN "bookTries" INTEGER NOT NULL DEFAULT 0;
-- Second lock: Supabase's browser API already has no rights on these tables, and with row security on it would still see nothing if someone granted them.
-- The app connects as the owner of the tables, which row security does not limit.
DO $$ DECLARE t record; BEGIN FOR t IN SELECT c.relname FROM pg_class c WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity AND pg_get_userbyid(c.relowner) = current_user LOOP EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.relname); END LOOP; END $$;
