# TutorPro Admin

Админка и API для ИС `РепетиторПро`.

Стек:
- `FastAPI`
- `SQLAlchemy`
- `React + Vite + TypeScript`
- `PostgreSQL` в production
- `SQLite` для локальной разработки по умолчанию
- `Docker Compose` для деплоя

## Структура

- `backend/` — API и модели данных
- `frontend/` — админка
- `docker-compose.yml` — production-сборка: `web + api + db`
- `deploy.env.example` — переменные окружения для сервера

## Локальный запуск

Backend:

```bash
cd backend
../.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Swagger:

```text
http://127.0.0.1:8000/docs
```

## Деплой через Docker

```bash
cp deploy.env.example deploy.env
docker compose --env-file deploy.env up -d --build
```

После запуска:
- сайт: `http://<server_ip>:<WEB_PORT>/`
- Swagger: `http://<server_ip>:<WEB_PORT>/docs`

## Примечания

- Для production frontend проксирует `/api`, `/docs`, `/redoc` и `/openapi.json` через nginx.
- При первом запуске API создаёт таблицы автоматически.
- Тестовые данные включаются переменной `SEED_DEMO_DATA=true`.
