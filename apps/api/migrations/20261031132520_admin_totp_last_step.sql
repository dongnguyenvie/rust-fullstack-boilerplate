-- The last TOTP time step an admin account accepted, so a code is accepted once (ACC-82). NULL
-- until the first code after this migration; a TOTP reset clears it.

-- +goose Up
ALTER TABLE "admin_accounts" ADD COLUMN "totp_last_step" BIGINT;

-- +goose Down
ALTER TABLE "admin_accounts" DROP COLUMN "totp_last_step";
