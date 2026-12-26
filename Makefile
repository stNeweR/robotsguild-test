.PHONY: help up down restart build rebuild logs \
	backend-shell db-shell db-psql \
	test lint build-frontend \
	migrate migrate-history migrate-stamp \
	clean

COMPOSE = docker compose
BACKEND_RUN = cd backend && uv run
FRONTEND_RUN = cd frontend &&

help: ## Список команд
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

# --- Docker ---

up: ## Поднять весь стек
	$(COMPOSE) up -d

down: ## Остановить стек
	$(COMPOSE) down

restart: ## Перезапустить стек
	$(COMPOSE) restart

build: ## Пересобрать все образы
	$(COMPOSE) build

rebuild: ## Пересобрать образы и пересоздать контейнеры
	$(COMPOSE) up -d --build

build-backend: ## Пересобрать только бэкенд
	$(COMPOSE) up -d --build backend

build-frontend: ## Собрать фронтенд (lint + build) и пересобрать контейнер
	$(FRONTEND_RUN) npm run lint && $(FRONTEND_RUN) npm run build
	$(COMPOSE) up -d --build frontend

logs: ## Логи всех контейнеров (Ctrl+C для выхода)
	$(COMPOSE) logs -f

logs-backend: ## Логи бэкенда
	$(COMPOSE) logs -f backend

# --- Разработка ---

test: ## Запустить тесты бэкенда
	$(BACKEND_RUN) pytest -q

lint: ## Линт фронтенда
	$(FRONTEND_RUN) npm run lint

backend-shell: ## Shell в контейнере бэкенда
	$(COMPOSE) exec backend sh

# --- База данных ---

db-psql: ## psql в контейнере базы
	$(COMPOSE) exec db psql -U postgres -d meetings

migrate: ## Накатить миграции (внутри контейнера бэкенда)
	$(COMPOSE) exec backend uv run alembic upgrade head

migrate-history: ## История миграций
	$(COMPOSE) exec backend uv run alembic current

migrate-stamp: ## Отметить текущую БД как head без применения
	$(COMPOSE) exec backend uv run alembic stamp head

# --- Прочее ---

clean: ## Остановить стек и удалить том базы (ВСЕ ДАННЫЕ БУДУТ УДАЛЕНЫ)
	$(COMPOSE) down -v
