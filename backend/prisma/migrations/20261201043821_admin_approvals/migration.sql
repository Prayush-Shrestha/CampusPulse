-- AlterEnum
ALTER TYPE "ClubStatus" ADD VALUE 'REJECTED';

-- AlterEnum
ALTER TYPE "EventStatus" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "clubs" ADD COLUMN     "rejectionReason" TEXT;

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "rejectionReason" TEXT;
