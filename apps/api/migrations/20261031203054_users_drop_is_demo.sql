-- Drop users.is_demo: the boilerplate has no demo members (ENG-404, ENG-563).

-- +goose Up
ALTER TABLE "users" DROP COLUMN "is_demo";

-- +goose Down
ALTER TABLE "users" ADD COLUMN "is_demo" BOOLEAN NOT NULL DEFAULT false;
