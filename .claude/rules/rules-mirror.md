---
description: .claude/rules is the source of truth; .cursor/rules mirrors it
alwaysApply: true
---

# Rules mirror

`.claude/rules/` is the source of truth. `.cursor/rules/` is a copy of it.

- Every `.claude/rules/<name>.md` has a `.cursor/rules/<name>.mdc` with the same content. The only difference is that links to sibling rules use `.mdc` in both the link text and the target: `[independent-branch.mdc](./independent-branch.mdc)`.
- Edit `.claude/rules/` first, then copy the change to `.cursor/rules/` in the same change. Never edit `.cursor/rules/` on its own. When the two differ, `.claude/rules/` wins.
- Adding, renaming, or deleting a rule in `.claude/rules/` does the same in `.cursor/rules/`.
- Rules on this branch belong to `raw/minimal/main` only (see [independent-branch.md](./independent-branch.md)).
