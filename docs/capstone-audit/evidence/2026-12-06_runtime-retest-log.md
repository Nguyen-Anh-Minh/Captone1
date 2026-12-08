# Runtime retest log — 2026-12-06 09:38–09:45 (+07), localhost:3000, demo accounts (quick-fill), build s30

| ID | Role | Call | Result |
|---|---|---|---|
| E-RT-01 | Student | PUT /students/me/profile {desiredSalaryMin:15000000, desiredSalaryMax:10000000} | 400 "Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu."; profile values unchanged (null, null) |
| E-RT-01b | Student | PUT profile {careerLevel:"CEO"} | 400 |
| E-RT-02 | Student | GET /students/me/cv-review | 200, keys: cvVersionId, status, ai, saved, rowVersion, confirmedAt, previous (PUT not executed) |
| E-RT-03 | Admin | POST /admin/ai-ops/models {Google, gemini-2.0-flash, promptVersion cv-parse-v3, CV_PARSE} | 201 {id:1}; repeat → 409 "Tổ hợp … đã được đăng ký."; audit AI_MODEL_REGISTER SUCCESS |
| E-RT-03b | Admin | same with promptVersion "cv-highlights@2" | 400 regex (defect D-01) |
| E-RT-04 | Student | GET /match/feedback?jobId (first recommended) → null; POST rating TOO_HIGH → 200; rating "WRONG" → 400; unknown job → 409 | as listed |
| E-RT-05 | HR | GET draft → null; PUT draft (step 2) → 200; PUT 120 KB → 500 (defect D-02); clear storage + re-login → /employer/jobs/new shows "Có bản nháp … (bước 3)" → Tiếp tục → "Bước 3/7"; DELETE → 204, GET → null | as listed |
| E-RT-06 | HR | GET /students/me/profile → 403; GET /admin/users → 403; no token GET /companies/me/job-draft → 401 | as listed |
| E-RT-07 | Student | GET /admin/users → 403; GET /companies/me/job-draft → 403 | as listed |
| E-RT-08 | Student | POST /jobs/:id/bookmark twice → 204, 204; list → 1 item with savedAt; DELETE → 0 | as listed |
| E-RT-09 | Student | /jobs page: heading "Nổi bật cho bạn" + 5 "Phù hợp CV của bạn" badges; /student: "Việc đã lưu" panel | screenshot 2026-12-06_jobs_featured-for-cv.jpg |
| E-RT-10 | Admin | POST /admin/users/bulk DELETE 37 test accounts (e2e.*, cvperf.*, perf.*, hr-member-test) | 37/37 ok |
| E-RT-11 | Admin | GET /admin/ai-ops/models running list | okf-2.1.0 MATCH 221 calls; gemini-3.5-flash-lite with prompt versions cv-highlights@2, learning-plan@2, assessment-bank@1, assessment-solve@1 |
