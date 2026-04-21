.PHONY: dev-up dev-down test lint migrate seed

# ── Infrastructure ────────────────────────────────────────────────────────────

dev-up:
	@echo "▶ Pulling images and starting dev stack..."
	docker compose up -d --build
	@echo "✔ Dev stack is up."
	@echo "  PostgreSQL  → localhost:5432"
	@echo "  Redis       → localhost:6379"
	@echo "  NATS        → localhost:4222  (monitoring: http://localhost:8222)"
	@echo "  LocalStack  → localhost:4566"
	@echo "  Mailhog     → http://localhost:8025"
	@echo "  pgAdmin     → http://localhost:5050  (admin@periapsis.com / admin)"

dev-down:
	@echo "▶ Stopping dev stack..."
	docker compose down
	@echo "✔ Dev stack stopped."

dev-clean:
	@echo "▶ Removing containers, networks, and volumes..."
	docker compose down -v --remove-orphans
	@echo "✔ Cleaned."

# ── Database ──────────────────────────────────────────────────────────────────

migrate:
	@echo "▶ Running database migrations..."
	alembic upgrade head

seed:
	@echo "▶ Seeding database with fixture data..."
	docker compose exec -T postgres psql \
	  -U periapsis_admin \
	  -d periapsis_platform \
	  -f /dev/stdin < infra/seed/seed.sql
	@echo "✔ Seed complete."

# ── Quality ───────────────────────────────────────────────────────────────────

lint:
	@echo "▶ Running linters (pre-commit)..."
	pre-commit run --all-files

test:
	@echo "▶ Running Python tests..."
	pytest
	@echo "▶ Running Go tests..."
	go test ./...
	@echo "▶ Running frontend tests..."
	cd frontend && npm test --watchAll=false
