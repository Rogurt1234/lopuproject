UPDATE "User" SET "role" = 'user' WHERE "role" = 'admin' AND NOT "emailVerified";
