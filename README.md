# Резюме встречи

Веб-приложение: вставьте текст расшифровки встречи — получите краткое резюме и список задач с ответственными, заказчиками и сроками (если они были названы на встрече). Результат сохраняется в историю, каждую запись можно открыть на отдельной странице вместе с оригиналом расшифровки.

## Стек

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2 (async), PostgreSQL, Alembic, slowapi (rate limiting), httpx, uv
- **LLM:** OpenRouter API (OpenAI-совместимый интерфейс), structured output через JSON Schema
- **Frontend:** React 19, TypeScript, Vite, TailwindCSS v4, react-router-dom v7, zustand
- **Инфраструктура:** Docker, docker-compose, nginx, Makefile

## Запуск через Docker

1. Скопируйте `.env.example` в `.env` и вставьте ключ OpenRouter:

   ```bash
   cp .env.example .env
   # откройте .env и задайте OPENROUTER_API_KEY
   ```

2. Поднимите стек:

   ```bash
   docker compose up --build
   ```

3. Откройте http://localhost:8080

- Фронтенд: http://localhost:8080 (nginx раздаёт статику и проксирует `/api` на бэкенд)
- API: http://localhost:8000 (документация — http://localhost:8000/docs)

При старте контейнера бэкенда автоматически накатываются миграции Alembic.

## Команды (Makefile)

```bash
make help            # все команды с описанием
make up / down       # управление стеком
make rebuild         # пересобрать все образы
make build-backend   # только бэкенд
make build-frontend  # lint + build фронта + его контейнер
make test            # тесты бэкенда
make migrate         # накатить миграции
make db-psql         # консоль базы
```

## Локальная разработка

### Backend

```bash
cd backend
uv sync
docker compose up -d db   # если БД не поднята
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

По умолчанию ожидает Postgres на `localhost:5432` (DSN — в `DATABASE_URL`).

### Frontend

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

Для работы через dev-сервер Vite задайте бэкенду `CORS_ORIGINS='["http://localhost:5173"]'`.

### Тесты

```bash
cd backend
uv run pytest
```

Тесты мокают вызовы LLM и используют отдельную БД `meetings_test` (создаётся один раз: `docker compose exec db psql -U postgres -c "CREATE DATABASE meetings_test;"`), рабочая база не затрагивается.

## Переменные окружения

| Переменная | Описание | По умолчанию |
|---|---|---|
| `OPENROUTER_API_KEY` | Ключ OpenRouter (обязательна для работы приложения) | — |
| `OPENROUTER_MODEL` | Модель | `deepseek/deepseek-chat-v3-0324:free` |
| `DATABASE_URL` | DSN PostgreSQL | `postgresql+psycopg://postgres:postgres@localhost:5432/meetings` |
| `CORS_ORIGINS` | Разрешённые origin (JSON-список) | `["http://localhost", "http://localhost:5173"]` |
| `RATE_LIMIT` | Лимит запросов на IP для `POST /api/summarize` | `5/minute` |

## Как устроено

Подробное описание — в [ARCHITECTURE.md](ARCHITECTURE.md), правила работы с кодом — в [AGENTS.md](AGENTS.md). Кратко:

- Бэкенд слоями: роутеры (HTTP) → usecase-ы (бизнес-логика) → репозитории (SQL). Обращение к LLM — только через сервис `app/services/llm/`: промпт строго запрещает выдумывать задачи, ответственных, заказчиков и сроки; ответ валидируется по JSON Schema `{summary, tasks[{title, responsible, customer, deadline}]}`, транзиентные сбои (лимиты, 5xx, сеть, таймауты) повторяются до 3 раз с экспоненциальной задержкой..
- Ошибки LLM (авторизация, лимиты, таймауты, недоступность) маппятся в понятные пользователю сообщения и показываются во всплывающем окне с кнопкой «Повторить»; введённый текст сохраняется.
- Фронтенд: главная страница с полем ввода (автоматически растёт под текст) и парящей панелью истории; страница встречи `/meeting/{id}` — оригинал расшифровки слева, резюме и задачи справа (панель можно скрыть). Обработка продолжается в фоне, если переключиться на другую запись.
- История — с курсорной пагинацией (`limit`, `X-Next-Cursor`), по умолчанию отдаётся последние 50 записей.
- Rate limiting на создание резюме — 5 запросов в минуту с IP (slowapi, в памяти процесса).

## Ограничения текущей версии

- Нет авторизации: история общая для всех пользователей.
- Лимит запросов хранится в памяти — при нескольких репликах бэкенда будет считаться «на реплику» (нужен общий storage, например Redis).
- Нет лимита на длину текста встречи (упирается в лимиты модели).
- Ошибки парсинга ответа модели не ретраятся.

## Что улучшил бы при большем времени

- Поиск по истории и кнопка «показать ещё» на пагинации.
- Стриминг прогресса обработки (WebSocket/SSE) вместо ротируемых фраз.
- Авторизация и персональная история.
- Экспорт результата в Markdown / копирование в буфер.
- CI (линт + тесты на каждый пуш) и развёртывание на публичный хостинг.
