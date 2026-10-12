# The YOLO pipeline (vision/README.md). CPU only: OpenVINO, no GPU needed.
FROM python:3.12-slim

# ffmpeg records people's visits to a stall (copying the stream, no re-encoding).
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY worker.py .
COPY models ./models

RUN useradd --system --uid 10001 vision \
 && mkdir /recordings && chown vision /recordings
USER vision

CMD ["python", "-u", "worker.py"]
