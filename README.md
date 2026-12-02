# Smart Campus Room Availability Checker

A web application for checking campus room availability based on fictional room schedules, current time, and booking rules.

## Features

- Check room availability by start and end time (in minutes from `00:00`, `0` to `1440`).
- Enforces acceptance criteria:
  - Start time must be in the future (`start > now`).
  - Booking duration must be `> 0` and `<= 120` minutes.
  - Overlapping bookings and blocked rooms are rejected.
  - Touching endpoints (adjacent intervals) are allowed.
  - Existing booking data is never modified.
- Clear validation feedback and explanation support.

## Setup

```bash
npm install
npm run dev
```

## Running Tests

```bash
npm test
```

Other useful checks:

```bash
npm run typecheck
npm run lint
npm run build
```
