-- DAK portal: reviewer email preferences (all on by default = current behaviour)
ALTER TABLE "User" ADD COLUMN "dakEmailNewApplication" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "dakEmailCustomerReply" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "dakEmailGermanAddress" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "dakEmailRequestOverdue" BOOLEAN NOT NULL DEFAULT true;

-- DAK portal: reviewers are emailed once when an information request is overdue
ALTER TABLE "DakInfoRequest" ADD COLUMN "overdueNotifiedAt" TIMESTAMP(3);

-- Requests that are already overdue today count as reported, so the first run
-- of the daily job does not send a burst of old alerts.
UPDATE "DakInfoRequest" SET "overdueNotifiedAt" = CURRENT_TIMESTAMP
WHERE "status" = 'open' AND "dueDate" IS NOT NULL AND "dueDate" < CURRENT_TIMESTAMP;
