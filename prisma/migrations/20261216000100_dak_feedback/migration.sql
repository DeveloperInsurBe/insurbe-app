-- CreateTable
CREATE TABLE "DakFeedback" (
    "id" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "reviewerEmail" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "pagePath" TEXT,
    "pageLabel" TEXT,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DakFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DakFeedback_status_createdAt_idx" ON "DakFeedback"("status", "createdAt");

-- CreateIndex
CREATE INDEX "DakFeedback_reviewerId_createdAt_idx" ON "DakFeedback"("reviewerId", "createdAt");

