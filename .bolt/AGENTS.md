# Project
Smart Campus room availability checker from the repaired Practice 08 project.
One room, fictional bookings, fixed current time, availability decisions only.

## Acceptance criteria
- AC1: Reject start >= end and past requests. Preserve the existing start-equals-now behavior; report any ambiguity before changing it.
- AC2: Reject durations longer than 120 minutes. Exactly 120 minutes is allowed when all other rules pass.
- AC3: Reject a blocked room.
- AC4: Reject overlapping intervals. Allow intervals touching only at endpoints.
- AC5: Never mutate booking data or create saved bookings.
- AC6: Preserve clear feedback and the existing responsive desktop/mobile UI.

## Engineering rules
Inspect before editing. Choose zero, one or two justified patterns.
Prefer a small module boundary and a pure availability function when UI and rules are coupled.
Pass the existing fixed current time as an input; do not use the real clock inside the rule function.
Keep validation order, messages and result shapes compatible with existing callers.
Use Adapter only for two real inconsistent input formats and Strategy only for two real required policies.
Do not invent formats or policies to justify a pattern.
No backend, database, login, new rooms, booking creation, redesign, Singleton or unnecessary class hierarchy.
Do not delete tests, weaken assertions or replace the application.

## Structure and commands
Before implementation, inspect the actual files and package scripts.
Fill in the real paths for the UI, rules, fixture data and tests below.
Fill in the verified install, test, development and build commands below.
Do not assume npm or any script exists; use the existing package manager and lockfile.
UI path: src/App.tsx
Rules path: src/validation.ts
Fixture path: src/data.ts
Tests path: src/validation.test.ts
Install command: npm install
Test command: npm test
Development command: npm run dev
Build command: npm run build

## Verification
Run the baseline tests before the refactor and the final tests afterwards.
Use fixed time and fresh fixture copies for each test.
Cover past time, equal/reversed intervals, 120/121 minutes, blocked room,
overlap, both touching endpoints and unchanged booking data.
Check actual desktop and mobile UI behavior separately from unit tests.
Report exact commands, real output, pass/fail/skip counts and unrun checks.
Explain changed files and remaining limitations. Never invent test or browser evidence.

## Instruction activation
Read and summarize this file explicitly when requested.
Do not claim that Bolt automatically loaded it or supports hooks, skills or subagents.
