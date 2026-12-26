# Архитектура

Общая схема: SPA-фронтенд (React, nginx) → REST API (FastAPI) → PostgreSQL; тяжёлая внешняя зависимость — OpenRouter (LLM). Аутентификации нет, история общая.

```
Браузер ──► nginx (frontend-контейнер, порт 8080)
              │  /api/* ──proxy──► FastAPI (backend-контейнер, порт 8000)
              │                          │
              │                          ├─► PostgreSQL (контейнер db, порт 5432)
              │                          └─► OpenRouter API (внешний, HTTPS)
```

## Backend (`backend/app/`)

Слои строго разделены, направление зависимостей — только вниз:

```
routers/      HTTP: валидация входа, вызов usecase, маппинг ошибок в статус-коды
   │  depends on
usecases/     бизнес-логика: вызов LLM, сборка схем, доменные исключения
   │  depends on
repositories/ весь SQL и только он: запросы, commit, курсорная пагинация
   │  depends on
database.py   engine/session/Base        models.py  SQLAlchemy-модели
```

- **`main.py`** — сборка приложения: middleware CORS, регистрация роутеров и обработчиков ошибок (`exceptions_handlers.py`). `create_all` не используется — схема накатывается Alembic (`alembic upgrade head` в CMD контейнера).
- **`routers/summarize.py`** — `POST /api/summarize`: rate limit (slowapi, лимит из `settings.rate_limit`, по умолчанию 5/мин на IP) → usecase → 200; `LLMError` → 502, валидация → 422.
- **`routers/history.py`** — история: `GET /api/history` (курсорная пагинация: `limit` до 200, курсор в `X-Next-Cursor`), `GET /api/history/{id}` (детальная схема включает транскрипт), `DELETE /api/history/{id}` (404 через `RecordNotFoundError`).
- **`services/llm/`** — единственная точка контакта с моделью: системный промпт со строгими правилами (только реальные задачи; не выдумывать ответственных/заказчиков/сроки; язык ответа = язык встречи), structured output через JSON Schema, нормализация ответа в DTO (`SummaryResult`/`TaskResult`), ретраи транзиентных сбоев (429/5xx/сеть/таймаут, до 3 попыток с экспоненциальной задержкой), классификация ошибок в `LLMError` с пользовательскими сообщениями.
- **`repositories/meeting_summary.py`** — CRUD + кодирование/декодирование курсора (base64 от `created_at|id`), фильтр `(created_at < c) OR (created_at = c AND id < cid)` для детерминированного порядка.
- **Ошибки**: `exceptions.py` (`RecordNotFoundError`) → 404; 422-хендлер отдаёт первое понятное сообщение валидации; 429 — свой текст. Всё регистрируется централизованно в `exceptions_handlers.py`.

## Frontend (`frontend/src/`)

React 19 + TypeScript, Vite, Tailwind v4, react-router-dom v7, zustand.

```
App.tsx ── BrowserRouter
   ├── MainPage (/)                ввод текста, запуск обработки, история
   └── MeetingPage (/meeting/:id)  запись слева, резюме и задачи справа
```

- **`store/summarizeStore.ts`** — ключевое решение: состояние обработки (idle/loading/success/error) живёт в zustand-сторе вне компонентов. Запрос, начатый на главной, **не прерывается навигацией**; `App.tsx` подписан на `success` и редиректит на страницу результата откуда угодно. Новый `start()` отменяет предыдущий запрос.
- **`MainPage`** — поле ввода (автосайз через CSS `field-sizing-content`), вставка из буфера, парящая панель истории (открывается из header), попап ожидания: три точки + ротируемые фразы; ошибки показываются в том же попапе с кнопками «Повторить» и закрыть. Esc закрывает панели.
- **`MeetingPage`** — две колонки: слева транскрипт (скролл внутри панели, высота привязана к правой колонке), справа резюме + задачи; кнопка скрывает/возвращает транскрипт. Кнопки «На главную» и «Удалить запись» вверху. `document.title` — тема встречи (первая фраза summary).
- **`api.ts`** — тонкий fetch-обёртка: единое место разбора `detail`, класс `ApiError` со статусом.

## Данные

Таблица `meeting_summaries`: `id` (UUID, PK), `created_at` (timestamptz, server default), `transcript` (text), `summary` (text), `tasks` (jsonb — `[{title, responsible?, customer?, deadline?}]`).

Миграции Alembic (`backend/alembic/`): асинхронный `env.py` (URL из `settings`), ревизии в `versions/`. Контейнер бэкенда стартует с `alembic upgrade head`; для баз без `alembic_version` — `stamp head`.

## API (кратко)

| Метод | Путь | Описание |
|---|---|---|
| POST | `/api/summarize` | текст встречи → резюме; 429 при превышении лимита |
| GET | `/api/history?limit=&cursor=` | страница истории, `X-Next-Cursor` |
| GET | `/api/history/{id}` | детально, включая транскрипт |
| DELETE | `/api/history/{id}` | удаление, 404 если нет |
| GET | `/api/health` | проверка живости |

## Надёжность

- LLM: таймаут 60 с, классификация ошибок (401/403 → ключ; 429 → лимит; сеть/таймаут/парсинг) в понятные сообщения, которые показывает попап.
- Rate limiting: slowapi, in-memory, на IP; при росте до нескольких реплик storage меняется на Redis без правок кода.
- Тесты: pytest, LLM замокан через `monkeypatch`, БД — отдельная `meetings_test`.
