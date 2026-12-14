ALTER TABLE "FavoriteStop" ADD COLUMN "lineIds" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "FavoriteStop" ADD COLUMN "directionIds" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "TransitDeparture" ADD COLUMN "directionId" TEXT;
CREATE INDEX "TransportStop_lat_lon_idx" ON "TransportStop"("lat", "lon");
CREATE TABLE "TransitLine" (
 "generation" TEXT NOT NULL, "id" TEXT NOT NULL, "feedId" TEXT NOT NULL,
 "shortName" TEXT NOT NULL, "type" TEXT NOT NULL, "color" TEXT, "directions" JSONB NOT NULL,
 PRIMARY KEY ("generation", "id")
);
CREATE INDEX "TransitLine_feedId_generation_idx" ON "TransitLine"("feedId", "generation");
CREATE TABLE "TransitLineStop" (
 "generation" TEXT NOT NULL, "lineId" TEXT NOT NULL, "stopId" TEXT NOT NULL, "directionId" TEXT NOT NULL,
 PRIMARY KEY ("generation", "lineId", "stopId", "directionId")
);
CREATE INDEX "TransitLineStop_generation_stopId_idx" ON "TransitLineStop"("generation", "stopId");
CREATE TABLE "TransitShape" (
 "generation" TEXT NOT NULL, "lineId" TEXT NOT NULL, "shapeId" TEXT NOT NULL,
 "directionId" TEXT NOT NULL, "headsign" TEXT NOT NULL, "coordinates" JSONB NOT NULL,
 PRIMARY KEY ("generation", "lineId", "shapeId", "directionId")
);
