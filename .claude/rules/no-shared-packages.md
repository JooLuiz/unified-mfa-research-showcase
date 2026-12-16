---
description: raw/minimal/main has no packages folder; each app owns its code like a conventional project
alwaysApply: true
---

# No shared packages

Build `raw/minimal/main` the way a typical team would, without an internal shared-library layer.

- Do not create a `packages/` folder or npm workspaces for internal shared libraries.
- Each app under `apps/` owns its code. Use `fetch`, `EventSource`, window events, and `postMessage` directly inside the app that needs them.
- When apps need the same code, duplicate it in each app or expose it through Module Federation from the app that owns it. Do not extract it into a package.
