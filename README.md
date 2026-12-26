# Резюме встречи

Веб-приложение: вставьте текст расшифровки встречи — получите краткое резюме и список задач с ответственными и сроками (если они были названы на встрече).

## Стек

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2 (async), PostgreSQL, httpx
- **LLM:** OpenRouter API (OpenAI-совместимый интерфейс), structured output через JSON Schema
- **Frontend:** React 18, TypeScript, Vite, TailwindCSS
- **Инфраструктура:** Docker, docker-compose, uv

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

## Локальная разработка

### Backend

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

По умолчанию ожидает Postgres на `localhost:5432` (можно поднять только БД: `docker compose up -d db`).

### Frontend

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

Для работы фронта через dev-сервер Vite задайте `CORS_ORIGINS='["http://localhost:5173"]'` для бэкенда.

### Тесты

```bash
cd backend
uv run pytest
```

Тесты используют Postgres из `docker compose` (порт 5432) и мокают вызовы LLM.

## Переменные окружения

| Переменная | Описание | По умолчанию |
|---|---|---|
| `OPENROUTER_API_KEY` | Ключ OpenRouter (обязательна для работы приложения) | — |
| `OPENROUTER_MODEL` | Модель | `deepseek/deepseek-chat-v3-0324:free` |
| `DATABASE_URL` | DSN PostgreSQL | `postgresql+psycopg://postgres:postgres@localhost:5432/meetings` |
| `CORS_ORIGINS` | Разрешённые origin (JSON-список) | `["http://localhost", "http://localhost:5173"]` |

## Как устроено

- `POST /api/summarize` принимает текст встречи, отправляет его в LLM через OpenRouter и сохраняет результат в PostgreSQL. Ответ модели строго валидируется по JSON Schema: `{summary, tasks[{title, responsible, deadline}]}`. Промпт явно запрещает выдумывать ответственных и сроки — они заполняются только если названы в тексте встречи.
- Ошибки LLM (авторизация, лимиты, таймауты, недоступность) маппятся в понятные пользователю сообщения.
- `GET /api/history`, `GET /api/history/{id}`, `DELETE /api/history/{id}` — история обработок.
- Схема БД создаётся при старте приложения (`create_all`); Alembic подключён, но миграции не используются — для одной таблицы это избыточно.
- Пустой ввод валидируется и на фронтенде (запрос не уходит), и на бэкенде (422).

## Ограничения текущей версии

- Нет авторизации: история общая для всех пользователей.
- Нет лимита на длину текста встречи (упирается в лимиты модели).
- Одна попытка запроса к LLM без очередей и кэширования.

## Что улучшил бы при большем времени

- Пагинация и поиск по истории.
- Стриминг ответа модели.
- Развёртывание (Vercel/Railway) и CI с прогоном тестов.
- Экспорт результата в Markdown/копирование в буфер.
