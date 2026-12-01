---
name: debug-bug
description: Reproduce, isolate and fix one bug in its own worktree — failing test first, smallest fix inside an agreed scope, focused tests, then a read-only review. Run inside a bug worktree (claude --worktree fix-<name>).
argument-hint: '<bug description> [scope: path or feature folder]'
disable-model-invocation: true
---

Debug and fix exactly one bug, keeping every change inside one part of the codebase.

Bug report: $ARGUMENTS

## 0. Check the workspace (stop if it fails)

- Run `git status` and `git worktree list`.
- You must be in a worktree on a non-`main` branch (started with
  `claude --worktree fix-<short-name>`). If you are on `main` or in the main checkout, stop and
  tell the user to run `claude --worktree fix-<short-name>` and then run `/debug-bug` again.
- If the working tree has changes that are not yours, stop and ask the user what to do with them.

## 1. Agree the scope before changing anything

- Work out the area the bug lives in, for example `src/features/support-requests/` or `server/`.
  Use the scope from the arguments if one was given.
- State the **allowed paths** (where you may edit) and the **read-only paths** (where you may
  only read). Tests for the allowed code count as allowed.
- If the report is too vague to reproduce (no steps, no expected vs. actual result, no area),
  ask up to three short questions and wait for the answers.

## 2. Investigate without editing

- Read only what you need: the component, its `hooks.ts`, `api.ts`, `src/services/` and the
  server route, following the data flow described in `CLAUDE.md`.
- For a wide search ("where is this state set?"), use a read-only Explore subagent so this
  conversation stays focused on the bug.
- For a regression, check `git log -p -- <file>` on the suspect files.
- Write a short **hypothesis**: the root cause, the file:line it is at, and the evidence for it.

## 3. Reproduce with a failing test

- Write the smallest test that fails because of the bug:
  - logic, hooks or components → a Vitest test next to the code (`*.test.ts(x)`), using
    `src/test/renderWithClient.tsx` for anything that needs TanStack Query
  - behaviour that only shows up in the browser → a Playwright spec in `tests/e2e/`
- For loading, error and empty-data bugs, reproduce them with `npm run mock:slow`,
  `mock:error` or `mock:empty`, and finish with `npm run mock:normal` or `npm run mock:reset`.
- Run only that test and confirm it **fails for the reason in your hypothesis**:
  - `npx vitest run <test-file> -t "<test name>"`
  - `npx playwright test tests/e2e/<file>.spec.ts`
- If it passes, or fails for another reason, your hypothesis is wrong. Go back to step 2 and do
  not change any code yet.

## 4. Make the smallest fix

- Change only files inside the allowed paths. If the fix really needs a file outside them,
  stop, explain why, and wait for approval.
- Fix the root cause, not the symptom. Do not refactor, rename or tidy unrelated code.
- Do not change the approved contracts in `src/features/support-requests/types.ts`. If the fix
  needs a contract change, stop and say so explicitly.
- Follow `CLAUDE.md` and `.claude/rules/`: shared UI components, design tokens, no `fetch` in
  components.

## 5. Verify, focused tests first and then everything

1. Run the reproducing test again. It must pass now.
2. Run the tests for the affected area, for example
   `npx vitest run src/features/support-requests`.
3. Run `npm run check` (typecheck, lint and unit tests).
4. If users can see the change, run `npm run test:e2e`.

If something fails, fix it inside the scope. After three failed fix attempts, stop and report
what you tried instead of guessing further.

## 6. Review the changes

- Run `git diff --stat`. Every changed file must be inside the allowed paths or be a test for
  them. Undo any change that is not.
- Ask the read-only `code-reviewer` subagent to review the diff for correctness, regressions
  and missing edge cases. Fix any confirmed bug-level finding.

## 7. Commit and report

- Commit on the current branch with a message like `fix(<area>): <what was wrong>`, and say in
  the body which test covers the bug. Do not push, open a PR or merge into `main` unless the
  user asks.
- Report in this format:
  - **Root cause:** one or two sentences, with file:line
  - **Fix:** what changed and why it is the smallest correct fix
  - **Proof:** the reproducing test (failed before, passes now) and the check results
  - **Files changed:** the list, all inside the agreed scope
  - **Follow-ups:** related problems you noticed but did not fix
