/*
  Warnings:

  - You are about to drop the column `matchedKeywords` on the `NewsItem` table. All the data in the column will be lost.
  - You are about to drop the column `newsExcludeKeywords` on the `Ticker` table. All the data in the column will be lost.
  - You are about to drop the column `newsKeywords` on the `Ticker` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "NewsItem" DROP COLUMN "matchedKeywords";

-- AlterTable
ALTER TABLE "Ticker" DROP COLUMN "newsExcludeKeywords",
DROP COLUMN "newsKeywords";
