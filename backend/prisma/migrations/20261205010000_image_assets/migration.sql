CREATE TABLE "ImageAsset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'real',
    "label" TEXT NOT NULL DEFAULT '',
    "sharedWithDevices" BOOLEAN NOT NULL DEFAULT false,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "bytes" INTEGER NOT NULL,
    "contentType" TEXT NOT NULL DEFAULT 'image/webp',
    "blurhash" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "encryptedBytes" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ImageAsset_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ImageAsset_ownerId_createdAt_id_idx" ON "ImageAsset"("ownerId", "createdAt", "id");
CREATE INDEX "ImageAsset_ownerId_sharedWithDevices_createdAt_id_idx" ON "ImageAsset"("ownerId", "sharedWithDevices", "createdAt", "id");
ALTER TABLE "ImageAsset" ADD CONSTRAINT "ImageAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
