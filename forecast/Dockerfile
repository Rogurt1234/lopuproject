FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FORECAST_DATA_DIR=/data
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir --require-hashes -r requirements.txt
RUN useradd --uid 1000 --create-home hommik && mkdir /data && chown hommik /data
COPY src ./src
USER hommik
EXPOSE 8010
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8010/health',timeout=2)"
CMD ["python","-m","uvicorn","src.app:app","--host","0.0.0.0","--port","8010","--workers","1","--limit-concurrency","16","--timeout-keep-alive","5"]
