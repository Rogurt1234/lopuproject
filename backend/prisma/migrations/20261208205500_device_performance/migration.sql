CREATE TABLE "DevicePerformanceHour" (
  "deviceId" TEXT NOT NULL REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL,
  "hour" TIMESTAMP(3) NOT NULL,
  "samples" INTEGER NOT NULL,
  "droppedSum" DOUBLE PRECISION NOT NULL,
  PRIMARY KEY ("deviceId", "generation", "hour")
);
CREATE INDEX "DevicePerformanceHour_hour_idx" ON "DevicePerformanceHour" ("hour");
