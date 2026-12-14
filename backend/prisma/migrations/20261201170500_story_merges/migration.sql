CREATE TABLE "StoryMerge" (
    "id" TEXT NOT NULL,
    "canonicalId" TEXT NOT NULL,
    "mergedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StoryMerge_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StoryMerge_canonicalId_fkey" FOREIGN KEY ("canonicalId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "StoryMerge_canonicalId_idx" ON "StoryMerge"("canonicalId");
