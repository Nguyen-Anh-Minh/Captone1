# Real job postings

`real-postings.json.gz` is loaded once by migration `0045-real-postings-only`. It holds public datasets only; nothing in it was written by the project.

| Dataset | Rows | Licence | Source | Used for |
|---|---|---|---|---|
| VietJobs 2025 (`vietjobs-2025`) | 5,000 of the dataset's postings, up to 350 per field | MIT | https://huggingface.co/datasets/dinhieufam/VietJobs | Job board, matching, recommendations. Read-only: no application on SCIP. Each posting links to its row in the source |
| TopCV IT 2026 (`topcv-it-2026`) | 1,550 dated IT postings, 16/12/2025 – 15/01/2026 | CC BY 4.0 (author: baocgb, Kaggle) | https://www.kaggle.com/datasets/baocgb/vietnam-it-jobs-raw-data-from-topcv-2026 | Skill trends and forecast; only counts are shown |

- SHA-256 of the VietJobs file that was imported: `85862b06fda4e814fe0c1d8622f173d189c92758345f77df16d1232d0c49d477`.
- Changes made to the source rows: field names mapped to SCIP fields, salary and experience parsed, skills matched to the SCIP dictionary, one phone number masked. Titles and descriptions are the source's own text.
- VietJobs does not publish employer names, so the board shows "Doanh nghiệp ẩn danh · VietJobs 2025".
- To import another file: `src/tools/import-market-data.ts`.
