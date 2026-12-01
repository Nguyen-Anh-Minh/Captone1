"""Environment configuration for the AI Service."""
import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv("DATABASE_URL", "mysql://sscip:sscip@localhost:3306/sscip")
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    rabbitmq_url: str = os.getenv("RABBITMQ_URL", "amqp://guest:guest@localhost:5672/")
    internal_token: str = os.getenv("INTERNAL_SERVICE_TOKEN", "")
    s3_endpoint: str = os.getenv("S3_ENDPOINT", "http://localhost:9000")
    s3_bucket: str = os.getenv("S3_BUCKET", "cvs")
    s3_access_key: str = os.getenv("S3_ACCESS_KEY", "")
    s3_secret_key: str = os.getenv("S3_SECRET_KEY", "")
    # python = the team's OKF (backend/ai/okf); stub = old development stub (STUB-NOT-OKF); http = OKF behind a URL
    okf_mode: str = os.getenv("OKF_MODE", "python")
    okf_url: str = os.getenv("OKF_URL", "")
    okf_python_entry: str = os.getenv("OKF_PYTHON_ENTRY", "") or "okf.engine:match"  # "package.module:function"
    okf_timeout: float = float(os.getenv("OKF_TIMEOUT_SECONDS", "5"))
    match_cache_ttl: int = int(os.getenv("MATCH_CACHE_TTL_SECONDS", str(24 * 3600)))
    llm_provider: str = os.getenv("LLM_PROVIDER", "")
    llm_api_key: str = os.getenv("LLM_API_KEY", "")
    llm_model: str = os.getenv("LLM_MODEL", "gemini-3.5-flash-lite")
    # Tried in order when the main model is overloaded (503) or out of quota (429); each model has its own quota.
    llm_fallback_models: str = os.getenv("LLM_FALLBACK_MODELS", "gemini-3.5-flash-lite,gemini-3.6-flash,gemini-2.5-flash")
    # false: no CV content (even masked) is sent to the LLM; CV highlights stay rule-based (CV_PIPELINE_PLAN S3).
    # Off unless set to "true" (BUSINESS_RULES: only with a PAID Gemini project; unpaid Gemini input may be read by
    # human reviewers). Rule-based CV highlights and the student's own review (cv_confirmed_data) work without it.
    llm_allow_cv_content: bool = os.getenv("LLM_ALLOW_CV_CONTENT", "false").strip().lower() == "true"
    # Second PII layer before every LLM call: a local Ollama model finds person names and addresses the regex
    # layer misses. When it fails the call is stopped (never sent unmasked). false = regex layer only.
    pii_ollama_enabled: bool = os.getenv("PII_OLLAMA_ENABLED", "true").strip().lower() != "false"
    ollama_base_url: str = os.getenv("OLLAMA_BASE_URL", "http://host.docker.internal:11434").rstrip("/")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")
    ollama_timeout: float = float(os.getenv("OLLAMA_TIMEOUT_SECONDS", "60"))
    # Characters per Ollama request: long CVs are split so nothing falls outside the model context (num_ctx 8192).
    ollama_chunk_chars: int = max(500, int(os.getenv("OLLAMA_CHUNK_CHARS", "3000")))
    # Output cap per request: a normal answer is < 100 tokens; a looping model is stopped instead of timing out.
    ollama_max_output_tokens: int = max(64, int(os.getenv("OLLAMA_MAX_OUTPUT_TOKENS", "256")))
    # Requests sent to Ollama at the same time (CPU inference: more in parallel = each one slower).
    ollama_concurrency: int = max(1, int(os.getenv("OLLAMA_CONCURRENCY", "1")))
    # How long Ollama keeps the model in RAM after a request (avoids reloading it for every CV).
    ollama_keep_alive: str = os.getenv("OLLAMA_KEEP_ALIVE", "30m")
    # Background LLM jobs (CV highlights, question banks, learning plans) handled at the same time.
    llm_background_concurrency: int = max(1, int(os.getenv("LLM_BACKGROUND_CONCURRENCY", "2")))
    # Only the first pages of a PDF are read: a CV is 1-3 pages, anything longer is not worth parsing whole.
    max_pdf_pages: int = int(os.getenv("CV_MAX_PDF_PAGES", "10"))
    # OCR (ADR-0007): CV images and scanned PDFs, read by Tesseract inside this container.
    ocr_binary: str = os.getenv("CV_OCR_BINARY", "tesseract")
    ocr_languages: str = os.getenv("CV_OCR_LANGUAGES", "vie+eng")
    ocr_max_pages: int = int(os.getenv("CV_OCR_MAX_PAGES", "3"))
    ocr_pdf_dpi: int = int(os.getenv("CV_OCR_PDF_DPI", "200"))
    ocr_timeout_seconds: int = int(os.getenv("CV_OCR_TIMEOUT_SECONDS", "60"))


settings = Settings()
