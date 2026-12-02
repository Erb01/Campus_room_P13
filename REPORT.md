# Practice Work #13 Report — Smart Campus Room Availability Checker

## 1. Repository & Tooling Info

- **Repository:** [Erb01/Campus_room_P13](https://github.com/Erb01/Campus_room_P13)
- **Live Demo (Bolt):** https://bolt.new/p/71802684
- **Baseline Commit (`main`):** `e2eccd0` (`chore: add baseline Smart Campus project with README and gitignore`)
- **Feature Branch:** `fix/duration-feedback`
- **Feature Commit:** `097b342` (`fix: show requested duration in >120 min validation message (refs #1, #2)`)
- **Pull Request:** [#3 — Fix: show requested duration in >120 min validation feedback](https://github.com/Erb01/Campus_room_P13/pull/3) (Merged)
- **Merge Commit (`main`):** `5310244` (`Merge pull request #3 from Erb01/fix/duration-feedback`)
- **AI Tool & Model:** Antigravity (Gemini 4 Hydrogen)

## 2. Team Members & Contributions

- **`Erb01` (Author / Repository Owner):** Created baseline commit (`e2eccd0`), created Issues #1 and #2, implemented the 121-minute validation message update and regression test `T07b` on `fix/duration-feedback` (`097b342`), opened PR #3, responded to review comments, attached before/after UI screenshots, and merged PR #3 (`5310244`).
- **`Deniskoken` (`Denis_woo`, Teammate / Reviewer):** Assigned owner of Issue #2, reviewed PR #3 diff in `src/validation.ts` and `src/validation.test.ts`, posted 2 review questions, verified test coverage, and approved PR #3.

## 3. Evidence Matrix

| Issue | Branch | Commit(s) | Pull Request | Reviewer & Decision | Test Result | Merge Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [#1](https://github.com/Erb01/Campus_room_P13/issues/1) (Owner: `Erb01`) | `fix/duration-feedback` | `097b342` | [#3](https://github.com/Erb01/Campus_room_P13/pull/3) | `Deniskoken` — **Approved** (2 review comments resolved) | Before: `74/74` passed; After: `75/75` passed (`npm test`, `typecheck`, `lint`, `build`) | Merged (`5310244`), Issue #1 closed automatically |
| [#2](https://github.com/Erb01/Campus_room_P13/issues/2) (Owner: `Deniskoken`) | `fix/duration-feedback` | `097b342` | [#3](https://github.com/Erb01/Campus_room_P13/pull/3) | `Deniskoken` — **Approved** | `T07b` (121-min regression test) passed (`75/75` total) | Merged (`5310244`), Issue #2 closed as completed |

## 4. Issues Created & Acceptance Criteria

### Issue #1: Improve validation message when booking duration exceeds 120 minutes
- **Owner:** `Erb01` | **Label:** `enhancement` | **Status:** Closed (via PR #3)
- **Current behavior:** Entering a slot longer than 120 minutes (for example, 121 minutes) showed `"Booking duration cannot exceed 120 minutes. Exactly 120 minutes is allowed."` without showing the requested duration.
- **Expected behavior:** Keep the rejection decision (`available: false`), but clearly state the requested duration (e.g., `121 minutes`) and the 120-minute maximum limit.
- **Acceptance Criteria:**
  - Duration > 120 minutes (e.g., 121) is still rejected (`available: false`).
  - The message clearly shows the requested duration and the 120-minute limit.
  - Existing booking logic and fictional room data are not changed.
  - Related to #2.

### Issue #2: Add regression test for 121-minute booking request
- **Owner:** `Deniskoken` | **Label:** `enhancement` | **Status:** Closed (completed in PR #3)
- **Current behavior:** Existing test `T07` only checked `available: false` for 720–841 and did not verify the updated feedback message.
- **Expected behavior:** Add a regression test verifying both `available: false` and the improved validation message for 121 minutes, while keeping 0-minute and 120-minute boundary cases passing.
- **Acceptance Criteria:**
  - Regression test covers a 121-minute request (720–841) and checks the validation message text.
  - Boundary cases (0, 120, 121 minutes), overlaps, blocked rooms, and adjacent intervals still pass.
  - Original `room.bookings` data remains unchanged.
  - Related to #1.

## 5. Human Code Review Evidence (PR #3)

- **Reviewer:** `Deniskoken`
- **Review Comments & Author Replies:**
  1. **`src/validation.ts` (`Deniskoken`):** *"Does changing the reason string break mapResultToReasonCode in src/explanation.ts? I saw it checks the text of the reason."*
     - **Reply (`Erb01`):** *"No, it does not break it. Line 57 of `src/explanation.ts` checks `result.reason.startsWith('Booking duration cannot exceed')`, so keeping that prefix keeps explanation mapping working. All 27/27 tests in `src/explanation.test.ts` still pass."* -> **Resolved**
  2. **`src/validation.test.ts` (`Deniskoken`):** *"Good regression test for 121 minutes. Did you also re-check 0-minute and 120-minute boundary cases and confirm room.bookings is unchanged?"*
     - **Reply (`Erb01`):** *"Yes, `T03` (0 min), `T06` (120 min), `T07b` (121 min), `T15`, and `T20` (confirming `room.bookings` is unchanged) all passed. Full checks passed as well: `npm test` (4 test files, 75/75 tests passed), plus `npm run typecheck` and `npm run lint` with 0 errors."* -> **Resolved**
- **Decision:** `Approved` by `Deniskoken`.

## 6. Test Evidence & Results Table

- **Baseline (`e2eccd0`, before change):** `npm test` -> **4 test files passed, 74/74 tests passed** (`src/validation.test.ts`: 25, `src/explanation.test.ts`: 27, `src/App.test.tsx`: 3, `src/csv.test.tsx`: 19).
- **After merge (`5310244`, after change):**
  - `npm test` -> **4 test files passed, 75/75 tests passed** (`src/validation.test.ts`: 26, `src/explanation.test.ts`: 27, `src/App.test.tsx`: 3, `src/csv.test.tsx`: 19).
  - `npm run typecheck` -> exited with code `0` (0 errors).
  - `npm run lint` -> exited with code `0` (0 errors).
  - `npm run build` -> exited with code `0` (`dist/` built cleanly).

| Test Case | Input / Scenario | Expected Result | Observed Result |
| :--- | :--- | :--- | :--- |
| Duration 0 min (`T03`) | `720–720`, `now=540` | `available: false` | `available: false` (Passed) |
| Duration 120 min (`T06`) | `720–840`, `now=540` | `available: true` | `available: true` (Passed) |
| Duration 121 min before (`T07`) | `720–841`, `now=540` | `available: false` | `available: false` (Passed) |
| Duration 121 min after (`T07b`) | `720–841`, `now=540` | `available: false`, message includes `requested 121 minutes` & `120` limit | `available: false`, exact message verified (Passed) |
| Overlap (`T09`–`T12`, `T17`) | `630–690` vs `[600–660]` | `available: false` | `available: false` (Passed) |
| Adjacent interval (`T08`) | `570–600` vs `[600–660]` | `available: true` | `available: true` (Passed) |
| Blocked room (`T13`) | `660–720`, `blocked: true` | `available: false` | `available: false` (Passed) |
| Unchanged bookings (`T15`, `T20`) | `room.bookings` array & items | Original references and values unchanged | Unchanged (Passed) |

## 7. AI-Agent Review Log (Read-Only, 3 Perspectives)

| Perspective | Finding & File/Line Evidence | Severity | Verification & Classification |
| :--- | :--- | :--- | :--- |
| **Security** | `src/validation.ts:44-48` interpolates `duration = end - start` into `reason`. Could non-numeric input or unsafe strings appear? | Low | Checked `src/validation.ts:7-23`: `parseTimeInput` allows only finite integers, `checkAvailability` guards `NaN`, and React escapes text output. **Classification: `unsupported`** (safe false positive). |
| **Performance** | `src/validation.ts:44-57` computes `const duration = end - start` once instead of repeating subtraction; booking loop remains `O(n)` over fictional bookings. | Info | Verified directly in `src/validation.ts:44-57` and `vitest` runtime (`26ms` for 26 validation tests). **Classification: `confirmed`**. |
| **Tests** | `src/validation.test.ts:82-89` (`T07b`) verifies the new 121-minute validation message, while `App.test.tsx` does not assert the exact UI string for 121 minutes. | Low | Checked `src/validation.test.ts:82-89` and `src/App.test.tsx`: unit test coverage is complete; UI integration text check is an optional future addition. **Classification: `confirmed`**. |

## 8. Background-Agent Task Design & Safeguards Plan (Issue #2)

- **Task Goal:** Add a regression test for a 121-minute booking request (`Issue #2`) without altering booking rules or fictional data.
- **Allowed Files:** `src/validation.test.ts` only.
- **Allowed Commands:** `npm test`, `npm run typecheck`, `npm run lint`, `git status`, `git diff`.
- **Runtime & Sandbox Boundaries:** Isolated sandbox without internet access, max 5-minute runtime, fictional test data only.
- **Forbidden Actions:** No reading `.env` or credentials, no production access, no deployment, no direct commits or merges to `main`.
- **Required Deliverables:** Isolated feature branch (`test/duration-121-regression`), minimal git diff, test command output logs, and a PR description linking Issue #2.
- **Human Approval & Rollback:** A human teammate must inspect the diff and test output and approve the PR before merging. If a regression appears after merge, revert safely via `git revert <merge-commit-sha>` on a new PR.

## 9. Reflection

Working together through Issues, a feature branch, and a Pull Request helped us catch a real dependency before merging: changing the error message in `src/validation.ts` could have broken `mapResultToReasonCode` in `src/explanation.ts` if we had removed the `"Booking duration cannot exceed"` prefix. Having a teammate review the diff, answering questions with test evidence, and verifying AI review claims against actual code kept the change small, preserved all fictional booking data, and ensured all 75 tests passed before merging.

## 10. Evidence Screenshots

- **Before (UI on `main` for 121 min):** `screenshots/01_before_121min.png`
- **After (UI on `fix/duration-feedback` for 121 min):** `screenshots/02_after_121min.png`
- **Issue Tracking:** `screenshots/03_issues_list.png`
- **PR #3 Review & Approval:** `screenshots/04_pr_review_approved.png`
- **Final Commit History on `main`:** `screenshots/05_final_commit_history.png`
