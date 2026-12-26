# TESTING_AND_QUALITY.md — SSCIP

## 1. Lệnh hiện có (chạy thật, không tự nhận pass)
| App | Lệnh | Thư mục |
|---|---|---|
| Web | `npm run lint` (tsc), `npm run build` | `frontend` |
| Core | `npm run lint` (tsc), `npm test` (jest), `npm run build` | `backend/core` |
| AI | `pytest` | `backend/ai` |

## 2. Chiến lược
| Tầng | Công cụ | Phạm vi |
|---|---|---|
| Core unit | Jest + ts-jest | `domain/*` (status machine, policy), service với repository mock |
| Core e2e | Jest + supertest + MySQL test (Docker) — *cần duyệt supertest* | luồng auth, apply, đổi status, upload CV |
| AI unit | pytest | pii, cv_parser, skill_normalizer, okf stub, matching (cache mock) |
| Web unit | Vitest + React Testing Library — *cần duyệt* | predicate `utils/`, component có logic, api-client refresh |
| E2E | Playwright — *Phase 6, cần duyệt* | đăng ký → upload CV → ứng tuyển → HR đổi status |

Ưu tiên test: business rule (BUSINESS_RULES §5, §9) > biên lỗi (413/415/428/409/422) > UI.

## 3. Quy tắc viết test
- Tên test mô tả hành vi: `it('rejects withdraw when status is INTERVIEW')`.
- Đặt cạnh code: `*.spec.ts` (Core), `*.test.ts(x)` (Web), `tests/unit/test_*.py` (AI).
- Không gọi dịch vụ ngoài thật (LLM, S3, OKF) trong unit test.
- Không dùng dữ liệu cá nhân thật trong fixture.

## 4. Gate CI (GitHub Actions)
1. Cài dependency từng app.
2. Web: lint + build. Core: lint + test + build. AI: pytest.
3. MySQL 8.4 service: chạy migration up → down → up trên DB rỗng.
4. Fail bất kỳ bước nào → không merge.

## 5. Checklist trước khi báo DONE
- [ ] Check §1 của app bị ảnh hưởng đã chạy và pass.
- [ ] Màn UI có loading / empty / error; thử ở 1440px, 1280px, 375px.
- [ ] Không lộ secret/PII trong log, response, UI.
- [ ] Tài liệu liên quan trong `docs/` đã cập nhật.

## 6. Chỉ tiêu chất lượng (từ tài liệu kiến trúc)
- Upload CV phản hồi < 2 s (p95) với 500 user mô phỏng (P-09).
- AI chết → Core vẫn chạy, task nằm trong queue, UI hiện "đang xử lý".
