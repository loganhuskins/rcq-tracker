# Worktrees

All feature work happens in one git worktree per issue (ADR 0003), so the Integration checkout stays on a clean `main` and several agents can work at once. Run every command from the worktree, not the Integration checkout.

## Create

```sh
scripts/worktree-new <issue> <slug>
```

This makes `.claude/worktrees/<issue>-<slug>` on branch `<issue>-<slug>` from `origin/main`.
`WORKTREE_BASE` overrides the base ref. Set it to `origin/<branch>` to base the worktree on another branch, such as a spec's integration branch: `WORKTREE_BASE=origin/2-my-spec scripts/worktree-new 7 some-slug`. Unset, the base is the remote's default branch (`origin/main`).

The script then:

- copies the gitignored files listed in `.worktreeinclude` (`.env`, `.env.local`),
- writes `PORT` and `E2E_PORT` to the worktree's `.env.local`, replacing any copied from the Integration checkout,
- installs dependencies with pnpm and the Playwright Chromium browser, and
- runs `scripts/doctor`, which prints the fix for each failed machine check. The worktree stays in place when a check fails; fix the machine and rerun `scripts/doctor` in it.

## Isolation

Nothing is shared between worktrees, so no coordination is needed.

- **Ports.** `deriveWorktreePorts` (`src/lib/worktree-ports.ts`) hashes the worktree's absolute path to a dev port (`PORT`) and an e2e port (`E2E_PORT`) in 3100-3999. They are fixed for that path and always differ. When `PORT` or `E2E_PORT` is unset, `pnpm dev` and `pnpm test:e2e` use these in any linked worktree (`.git` is a file), including one Claude Code creates with `isolation: "worktree"`, so no `.env.local` is needed. The Integration checkout (`.git` is a folder) uses 3000 and 3100. A value in `.env.local` or the environment wins. Two paths can in theory hash to the same port; if one does, set the port in `.env.local`.
- **Databases.** `data/dev.db` (dev) and `data/e2e.db` (e2e) are relative to the worktree and gitignored. Integration tests use a fresh temporary file per suite.
- **Build output.** `.next` (dev, build) and `.next-e2e` (e2e) live in the worktree.

## Run

```sh
pnpm dev            # on this worktree's PORT
pnpm test           # unit, integration, e2e (on E2E_PORT), beside a running pnpm dev
pnpm check:full
```

The scripts load `.env.local` themselves.

## Finish

Commit, then push and open a PR whose body says `Closes #<issue>`:

```sh
git push -u origin HEAD:<issue>-<slug>
gh pr create    # body: Closes #<issue>
```

Then label it `release:*`, or leave it unlabelled, per `releasing.md`.

Merge PRs with a merge commit, not a squash, so the cleanup safeguards below can tell the branch is merged.

## Clean up

After the PR merges, from the Integration checkout:

```sh
git worktree remove .claude/worktrees/<issue>-<slug>
git branch -d <issue>-<slug>
```

Git guards the work: `git worktree remove` refuses a worktree with uncommitted changes, and `git branch -d` refuses an unmerged branch. There is no cleanup script. Do not pass `--force` or `-D` unless you mean to throw the work away.
