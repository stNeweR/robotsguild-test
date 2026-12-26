# AGENTS.md

Инструкции для AI-агентов и разработчиков, работающих в этом репозитории.

## Что это за проект

Веб-приложение «Резюме встречи»: пользователь вставляет текст расшифровки встречи, бэкенд отправляет её в LLM через OpenRouter и сохраняет результат (резюме + задачи) в PostgreSQL. Фронтенд — SPA на React с двумя страницами: главная (ввод текста) и `/meeting/:id` (просмотр результата).

## Команды

Все основные команды обёрнуты в Makefile (корень репозитория):

```bash
make help             # список всех команд
make up / make down   # поднять/остановить стек docker compose
make rebuild          # пересобрать все образы и пересоздать контейнеры
make build-backend    # пересобрать только бэкенд
make build-frontend   # lint + build фронта и пересборка его контейнера
make test             # тесты бэкенда (pytest)
make lint             # линт фронтенда (oxlint)
make logs-backend     # логи бэкенда
make migrate          # накатить миграции Alembic (в контейнере)
make db-psql          # psql в контейнере базы
```

Точечные запуски:

- Тесты бэкенда: `cd backend && uv run pytest -q` (используют БД `meetings_test`, **не трогайте** рабочую `meetings`).
- Сборка фронта: `cd frontend && npm run lint && npm run build`.

## Жёсткие правила

1. **После правок фронтенда** результат попадает в браузер только через пересборку Docker-образа: `make build-frontend`. Локальный `npm run build` сам по себе контейнер не обновляет.
2. **Тесты бэкенда никогда не должны работать с БД `meetings`** — только с `meetings_test` (задано в `backend/tests/conftest.py` через `DATABASE_URL`). Не меняйте это без необходимости.
3. **`.env` в корне — секреты.** В репозиторий не коммитить (есть в `.gitignore`). Пример переменных — `.env.example`.
4. Схема БД меняется **только через Alembic-миграции** (`backend/alembic/versions/`), не через `create_all`. Для существующей БД без `alembic_version` — `make migrate-stamp`.
5. Не коммить мёртвый код и временные файлы (логи, `dist/` не нужен — он собирается в образе).

## Структура

- `backend/app/` — FastAPI-приложение слоями: `routers/` (тонкие, HTTP-маппинг) → `usecases/` (бизнес-логика) → `repositories/` (SQL). Правило: роутер не содержит SQL и вызовов LLM.
- `backend/app/services/llm/` — единственная точка контакта с OpenRouter: `errors.py` (LLMError и тексты), `schemas.py` (промпт, JSON Schema, константы ретраев), `dto.py` (pydantic-модели результата), `client.py` (запрос, ретраи транзиентных сбоев, нормализация).
- `backend/app/exceptions_handlers.py` — регистрация обработчиков ошибок (вызывается из `main.py`).
- `backend/app/ratelimit.py` — лимитер slowapi (in-memory, ключ — IP).
- `backend/tests/` — API-тесты pytest + monkeypatch LLM.
- `frontend/src/pages/` — страницы (`MainPage`, `MeetingPage`); `components/` — переиспользуемые блоки; `store/` — zustand-сторы.
- Обработка резюме живёт во фронтенд-сторе `store/summarizeStore.ts` (не в компоненте!) — навигация между страницами не прерывает запрос.

## Соглашения

- Бэкенд: Python 3.12+, типы обязательны, async SQLAlchemy, ответы — pydantic-схемы из `schemas.py`. Новые поля задач/ответов добавлять и в `schemas.py`, и в JSON Schema промпта (`app/services/llm/schemas.py`), и в DTO (`app/services/llm/dto.py`), и в тесты.
- Фронтенд: TypeScript (строгий), функциональные компоненты, Tailwind v4, react-router-dom v7, zustand. UI-тексты — на русском.
- Коммиты — на русском, кратко, по одному логическому изменению.

## Проверка перед сдачей работы

1. `make test` — все тесты зелёные.
2. `make build-frontend` — lint и сборка без ошибок.
3. `make build-backend && make up` — стек поднимается, миграции накатываются, `curl localhost:8000/api/health` → `{"status":"ok"}`.
