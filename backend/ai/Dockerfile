FROM python:3.11-slim
WORKDIR /srv
# OCR for CV images and scanned PDFs (ADR-0007): Tesseract + Vietnamese language data (English is included).
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-vie \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY okf ./okf
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
