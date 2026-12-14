-- Stay-logged-in session defaults (owner order 2026-12-14).
--
-- A login now lasts up to 7 days with a 24-hour idle window instead of
-- dying after 30 idle minutes / 12 hours absolute, which logged the
-- owner out on every return visit. Existing policy rows keep whatever
-- they explicitly set; only the column defaults for new rows change.
ALTER TABLE "OrganizationSecurityPolicy" ALTER COLUMN "sessionIdleMinutes" SET DEFAULT 1440;
ALTER TABLE "OrganizationSecurityPolicy" ALTER COLUMN "sessionAbsoluteMinutes" SET DEFAULT 10080;
