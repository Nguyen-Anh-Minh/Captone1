# ADR-0004: OKF và LLM nằm sau adapter

**Bối cảnh.** OKF là module bắt buộc của đề tài và đang được nhóm tự xây; nhà cung cấp LLM và model có thể đổi (Gemini quá tải, hết hạn mức).

**Quyết định.** Mọi matching đi qua `OkfAdapter` với hợp đồng Pydantic (`contract.py`) và ba chế độ `OKF_MODE`: `python` (engine của nhóm, `okf/engine.py`), `stub` (đếm kỹ năng trùng, gắn nhãn `STUB-NOT-OKF`), `http` (dịch vụ OKF ngoài). Mọi lời gọi LLM đi qua `LlmGateway` (prompt có id + phiên bản, kiểm schema đầu ra, model dự phòng). Khoá cache match gồm phiên bản OKF, hash ontology và hash level.

**Hệ quả.** Đổi engine hoặc model không đụng tới route/service. Chất lượng OKF đo được độc lập bằng `python -m okf.eval` trên nhãn của giảng viên (VERIFIED_HIRING_PLAN §4) — chưa có nhãn thật thì chưa có bằng chứng chất lượng.
