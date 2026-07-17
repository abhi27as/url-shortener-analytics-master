# URL Shortener with Analytics

A simple, fast, and beautiful URL shortener built with FastAPI, SQLite, and vanilla JavaScript. Includes click tracking, detailed analytics, and user authentication.

## Features

- Create short URLs with custom or auto-generated codes
- Click tracking (IP, User-Agent, Referrer)
- Analytics dashboard: total clicks, daily breakdown, recent clicks
- JWT authentication (register/login)
- Expiring links (optional)
- RESTful API with automatic OpenAPI docs at `/docs`
- Clean, responsive web interface with Tailwind CSS
- Production-ready: can be deployed with Docker or any WSGI server

## Tech Stack

- **Backend**: FastAPI, SQLAlchemy 2.0, Pydantic v2
- **Database**: SQLite (easy to migrate to PostgreSQL)
- **Auth**: JWT with python-jose, bcrypt with passlib
- **Frontend**: Tailwind CSS, vanilla JavaScript (no frameworks)
- **API Docs**: Swagger UI / ReDoc (`/docs`, `/redoc`)

## Project Structure

```
url-shortener-analytics/
├── app/
│   ├── main.py          # FastAPI app
│   ├── database.py      # DB connection
│   ├── models.py        # SQLAlchemy models
│   ├── schemas.py       # Pydantic schemas
│   ├── auth.py          # Auth utilities
│   └── routers/
│       ├── auth.py      # /auth endpoints
│       └── urls.py      # /urls endpoints, redirect
├── static/
│   ├── css/
│   │   └── styles.css
│   └── js/
│       └── app.js
├── templates/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   └── dashboard.html
├── requirements.txt
├── .env.example
└── README.md
```

## Quick Start

1. **Clone and install dependencies**
   ```bash
   git clone <your-repo>
   cd url-shortener-analytics
   python -m venv venv
   source venv/bin/activate  # Linux/Mac
   # venv\Scripts\activate   # Windows
   pip install -r requirements.txt
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env and change SECRET_KEY to a random value
   ```

3. **Run the server**
   ```bash
   uvicorn app.main:app --reload
   ```

4. **Open the app**
   - Frontend: http://127.0.0.1:8000
   - API docs: http://127.0.0.1:8000/docs
   - Dashboard: http://127.0.0.1:8000/dashboard

## API Endpoints

### Authentication
- `POST /auth/register` – Register new user
- `POST /auth/login` – Get JWT token (form data: username, password)
- `GET  /auth/me` – Get current user info (requires auth)

### URLs (require auth unless noted)
- `GET    /urls/` – List your URLs
- `POST   /urls/` – Create a new short URL
- `GET    /urls/{id}` – Get URL details
- `DELETE /urls/{id}` – Deactivate URL
- `GET    /urls/{id}/stats` – Get analytics for a URL
- `GET    /s/{short_code}` – **Public** redirect endpoint (no auth)

## How to Deploy

### Easy (Docker)
```Dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Build & run:
```bash
docker build -t url-shortener .
docker run -p 8000:8000 url-shortener
```

### VPS / Cloud
- Ensure port 8000 open
- Use gunicorn with uvicorn workers for production:
```bash
gunicorn -k uvicorn.workers.UvicornWorker app.main:app -w 4 -b :8000
```
- Set up Nginx reverse proxy with SSL

### Fly.io / Railway / Heroku
- All work with the standard Dockerfile or buildpacks

## Database Migrations

For SQLite, tables are created automatically on startup. For production (PostgreSQL), you may want to use Alembic for migrations.

## Customization

- Change default short code length in `app/routers/urls.py:generate_short_code()`
- Adjust token expiry in `.env`
- Add email verification, rate limiting, etc.

## License

MIT

## Author
'' Abhishek R ''
---

Made with ❤️ using FastAPI.
