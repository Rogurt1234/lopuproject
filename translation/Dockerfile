FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app/src HOME=/var/lib/hommik-translation ARGOS_PACKAGES_DIR=/models ARGOS_DEVICE_TYPE=cpu
COPY requirements*.txt ./
RUN pip install --no-cache-dir -r requirements-models.txt && mkdir -p /models /var/lib/hommik-translation && chown -R 65532:65532 /models /var/lib/hommik-translation
COPY src ./src
USER 65532:65532
EXPOSE 8020
CMD ["python", "-m", "uvicorn", "hommik_translation.app:app", "--host", "0.0.0.0", "--port", "8020", "--limit-concurrency", "16", "--timeout-keep-alive", "5", "--no-access-log"]
