# Stage 1: Build React + Vite + Tailwind CSS frontend
FROM node:22-slim AS frontend-builder

WORKDIR /app/frontend

ARG VITE_ADOBE_KIT_ID=""
ENV VITE_ADOBE_KIT_ID=${VITE_ADOBE_KIT_ID}

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Stage 2: Python 3.13 + FastAPI + scikit-learn runtime serving API & built SPA
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY preprocessing.py ./
COPY backend/ ./backend/
COPY models/ ./models/
COPY splits/ ./splits/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
