# Technical Diagnosis | TaskFlow

Independent synthetic diagnostic fixture. Source inspection shows that the dashboard count filters completed tasks on created_at while the weekly list filters on updated_at; the dashboard also refreshes a periodic cache separately from writes. These are two distinct plausible mechanisms behind the discrepancy. This repository retains the incident for investigation; no repair or new test result is claimed here.

[Rango B evidence index](https://github.com/SintaraAMV/rango-b-hub) · [Sintara Studios technical services](https://sintara-studios.com/rango-b)

## Original technical documentation

**This is a synthetic demonstration case** for a technical diagnostic exercise.

A small team task management application with a tasks list and a dashboard summary.

## Installation

Requires Node.js 18 or higher.

```bash
npm install
```

## Running

```bash
npm start
```

Available at http://localhost:3000

On first run a SQLite database (`taskflow.db`) is created and seeded with sample data.

## Basic Functionality

- View and filter tasks (all / completed this week)
- Mark pending tasks as completed
- Dashboard showing a “Completed this week” count
- Two views: Tasks list and Dashboard

## The Incident

Users have reported that the “Completed this week” number on the Dashboard sometimes does not match the tasks that appear when filtering the Tasks list by “Completed this week”.

Observed pattern:
- Does not happen on every load or every action
- The Tasks list filter and the Dashboard can show different counts for what should be the same set
- Both endpoints return 200
- After some time or after certain activity the numbers may diverge
- Restarting the application sometimes makes them match again, sometimes the mismatch reappears later
- No clear HTTP errors

Expected behavior: the Dashboard count and the filtered Tasks list should agree on how many tasks are completed this week.

## Loading Test Data

Data is seeded automatically on first start if the database is empty. To reset:

```bash
rm taskflow.db
npm start
```

## Notes

- Synthetic data only
- No authentication
- Local persistence
- Recent activity includes summary reporting additions and list filter work

## Evidence Available

Users have noted mismatches between the two views. Specific numeric examples are included in the case materials.
