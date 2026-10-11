# The YOLO pipeline (vision/README.md). CPU only: OpenVINO, no GPU needed.
FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY worker.py .
COPY models ./models

RUN useradd --system --uid 10001 vision
USER vision

CMD ["python", "-u", "worker.py"]
