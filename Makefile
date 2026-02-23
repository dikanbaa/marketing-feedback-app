.PHONY: dev setup db db-stop db-wait migrate generate studio clean nuke help

-include .env
export DATABASE_URL

help:
	@echo ""
	@echo "  Pulse Development Commands"
	@echo "  ─────────────────────────────────────"
	@echo "  make dev        Install deps, start DB, migrate, run dev server"
	@echo "  make db         Start Postgres container"
	@echo "  make db-stop    Stop Postgres container"
	@echo "  make migrate    Apply all Prisma migrations"
	@echo "  make generate   Generate Prisma client"
	@echo "  make studio     Open Prisma Studio"
	@echo "  make clean      Stop containers, keep data"
	@echo "  make nuke       Stop containers and destroy all data"
	@echo ""

dev: setup db-wait migrate generate
	npm run dev

node_modules: package.json package-lock.json
	npm ci
	@touch node_modules

db:
	docker compose up -d db
	@echo "Postgres running on localhost:5432"

db-stop:
	docker compose down

db-wait: db
	@echo "Waiting for Postgres..."
	@until docker compose exec db pg_isready -U pulse -q 2>/dev/null; do sleep 0.5; done
	@echo "Postgres ready."

migrate:
	npx prisma migrate deploy

generate:
	npx prisma generate

studio:
	npx prisma studio

clean:
	docker compose down
