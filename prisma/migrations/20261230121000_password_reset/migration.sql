-- AlterTable
ALTER TABLE `User`
    ADD COLUMN `email` VARCHAR(254) NULL,
    ADD UNIQUE INDEX `User_email_key`(`email`);

-- CreateTable
CREATE TABLE `PasswordResetToken` (
    `userId` INTEGER NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `requestWindowStartedAt` DATETIME(3) NOT NULL,
    `requestCount` INTEGER NOT NULL DEFAULT 1,
    `usedAt` DATETIME(3) NULL,

    UNIQUE INDEX `PasswordResetToken_tokenHash_key`(`tokenHash`),
    INDEX `PasswordResetToken_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`userId`),
    CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
