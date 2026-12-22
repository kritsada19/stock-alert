-- CreateEnum
CREATE TYPE "RuleType" AS ENUM ('PRICE_CROSS', 'EMA_CROSS', 'RSI_LEVEL', 'MACD_CROSS');

-- CreateEnum
CREATE TYPE "Direction" AS ENUM ('UP', 'DOWN', 'BOTH');

-- CreateEnum
CREATE TYPE "RuleState" AS ENUM ('UNKNOWN', 'ABOVE', 'BELOW');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "Ticker" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "newsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "newsKeywords" TEXT[],
    "newsExcludeKeywords" TEXT[],
    "newsLastFetchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ticker_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertRule" (
    "id" TEXT NOT NULL,
    "tickerId" TEXT NOT NULL,
    "type" "RuleType" NOT NULL,
    "direction" "Direction" NOT NULL,
    "params" JSONB NOT NULL,
    "timeframe" TEXT NOT NULL DEFAULT '1day',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "state" "RuleState" NOT NULL DEFAULT 'UNKNOWN',
    "version" INTEGER NOT NULL DEFAULT 0,
    "lastBarDate" DATE,
    "lastTriggeredAt" TIMESTAMP(3),
    "cooldownMinutes" INTEGER,
    "cooldownUntil" TIMESTAMP(3),
    "lastPrice" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertEvent" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT,
    "symbol" TEXT NOT NULL,
    "ruleType" "RuleType" NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "triggeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveryStatus" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "deliveredAt" TIMESTAMP(3),
    "lastError" TEXT,

    CONSTRAINT "AlertEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyBar" (
    "tickerId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "open" DOUBLE PRECISION NOT NULL,
    "high" DOUBLE PRECISION NOT NULL,
    "low" DOUBLE PRECISION NOT NULL,
    "close" DOUBLE PRECISION NOT NULL,
    "volume" BIGINT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyBar_pkey" PRIMARY KEY ("tickerId","date")
);

-- CreateTable
CREATE TABLE "NewsItem" (
    "id" TEXT NOT NULL,
    "tickerId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'finnhub',
    "externalId" TEXT NOT NULL,
    "urlHash" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "summary" TEXT,
    "url" TEXT NOT NULL,
    "source" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "matchedKeywords" TEXT[],
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "NewsItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketHoliday" (
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "closeTimeEt" TEXT,
    "source" TEXT NOT NULL,

    CONSTRAINT "MarketHoliday_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "ApiUsage" (
    "provider" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ApiUsage_pkey" PRIMARY KEY ("provider","day")
);

-- CreateTable
CREATE TABLE "JobLease" (
    "job" TEXT NOT NULL,
    "leaseUntil" TIMESTAMP(3) NOT NULL,
    "lastRunAt" TIMESTAMP(3),
    "lastStatus" TEXT,
    "lastError" TEXT,

    CONSTRAINT "JobLease_pkey" PRIMARY KEY ("job")
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Ticker_symbol_key" ON "Ticker"("symbol");

-- CreateIndex
CREATE INDEX "AlertRule_tickerId_enabled_idx" ON "AlertRule"("tickerId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "AlertEvent_dedupeKey_key" ON "AlertEvent"("dedupeKey");

-- CreateIndex
CREATE INDEX "AlertEvent_triggeredAt_idx" ON "AlertEvent"("triggeredAt");

-- CreateIndex
CREATE INDEX "AlertEvent_deliveryStatus_triggeredAt_idx" ON "AlertEvent"("deliveryStatus", "triggeredAt");

-- CreateIndex
CREATE INDEX "NewsItem_tickerId_publishedAt_idx" ON "NewsItem"("tickerId", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "NewsItem_tickerId_provider_externalId_key" ON "NewsItem"("tickerId", "provider", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "NewsItem_tickerId_urlHash_key" ON "NewsItem"("tickerId", "urlHash");

-- CreateIndex
CREATE INDEX "LoginAttempt_ipHash_createdAt_idx" ON "LoginAttempt"("ipHash", "createdAt");

-- AddForeignKey
ALTER TABLE "AlertRule" ADD CONSTRAINT "AlertRule_tickerId_fkey" FOREIGN KEY ("tickerId") REFERENCES "Ticker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertEvent" ADD CONSTRAINT "AlertEvent_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AlertRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyBar" ADD CONSTRAINT "DailyBar_tickerId_fkey" FOREIGN KEY ("tickerId") REFERENCES "Ticker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewsItem" ADD CONSTRAINT "NewsItem_tickerId_fkey" FOREIGN KEY ("tickerId") REFERENCES "Ticker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
