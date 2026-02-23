.PHONY: init dev setup db db-stop db-wait migrate generate studio clean nuke help


help:
	@echo ""
	@echo "  Pulse Development Commands"
	@echo "  ─────────────────────────────────────"
	@echo "  make init       Install deps, start DB, migrate, generate client"
	@echo "  make dev        Run init + start dev server"
	@echo "  make db         Start Postgres container"
	@echo "  make db-stop    Stop Postgres container"
	@echo "  make migrate    Apply all Prisma migrations"
	@echo "  make generate   Generate Prisma client"
	@echo "  make studio     Open Prisma Studio"
	@echo "  make clean      Stop containers, keep data"
	@echo "  make nuke       Stop containers and destroy all data"
	@echo ""

init: setup db-wait migrate generate
	@echo "Ready to develop — run 'make dev' to start the server."

dev: init
	npm run dev

node_modules: package.json package-lock.json
	npm ci
	@touch node_modules

db:
	@docker compose up -d --wait db

db-stop:
	docker compose down

db-wait: db
	@echo "Postgres ready."

migrate:
	npx prisma migrate deploy

generate:
	npx prisma generate

studio:
	npx prisma studio

clean:
	docker compose down
