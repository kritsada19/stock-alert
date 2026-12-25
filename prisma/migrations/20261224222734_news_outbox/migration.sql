-- CreateEnum
CREATE TYPE "NewsStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- AlterTable
ALTER TABLE "NewsItem" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "lastError" TEXT,
ADD COLUMN     "related" TEXT,
ADD COLUMN     "skipReason" TEXT,
ADD COLUMN     "status" "NewsStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "Ticker" ADD COLUMN     "newsSince" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "NewsItem_urlHash_idx" ON "NewsItem"("urlHash");

-- CreateIndex
CREATE INDEX "NewsItem_status_publishedAt_idx" ON "NewsItem"("status", "publishedAt");
