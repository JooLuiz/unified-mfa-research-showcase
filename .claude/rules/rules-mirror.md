---
description: .claude/rules is the source of truth; .cursor/rules mirrors it, and both are identical on every branch
alwaysApply: true
---

# Rules mirror

`.claude/rules/` is the source of truth. `.cursor/rules/` is a copy of it.

- Every `.claude/rules/<name>.md` has a `.cursor/rules/<name>.mdc` with the same content. The only difference is
  that links to sibling rules use `.mdc` in both the link text and the target: `[cross-branch-tests.mdc](./cross-branch-tests.mdc)`.
- Edit `.claude/rules/` first, then copy the change to `.cursor/rules/` in the same change. Never edit
  `.cursor/rules/` on its own. When the two differ, `.claude/rules/` wins.
- Adding, renaming, or deleting a rule in `.claude/rules/` does the same in `.cursor/rules/`.
- Rules are identical on `main`, every `mesh/*` branch, and `minimal/main`. A rule that applies to one branch says so in its text
  and still lands on `main` first (see [mesh-tracks-main.md](./mesh-tracks-main.md)). Do not add branch-only
  rule files.
