# Releasing

Every green push to `main` publishes an image tagged `sha-<short>`. A Release (see `GLOSSARY.md`) happens when a PR merged since the latest version tag carries a `release:*` label. The agent that opens a PR into `main` decides the label; nobody tags by hand.

## Label the PR

Before opening or finishing a PR into `main`, decide whether the merged result should be a Release, and at which level. Label it yourself; do not ask.

Release when the shipped image behaves differently:

- **Release:** a change to `src/`, `drizzle/`, `deploy/`, or a production dependency.
- **No label:** docs, tests, agent config, CI-only files, or dev dependencies.

Pick the level from the point of view of the person who runs the image:

- `release:major`: they must act. A renamed or removed env var, a migration that needs a manual step, a changed volume or port contract.
- `release:minor`: a new feature or a visible change in behaviour.
- `release:patch`: a fix, or a production dependency bump.

The rules above are the default; use judgement on a change they do not cover. Use exactly one label:

```sh
gh pr edit <number> --add-label release:minor
```

`ci.yml`'s `labels` job creates the three `release:*` labels on every push to `main`, so they already exist (see "Labels" below).

Only PRs into `main` need a label. In `/implement-spec`, label the integration PR, not the ticket PRs into the integration branch.

## What the workflow does

`ci.yml`'s `publish` job runs on a push to `main` after `check` and `docker` pass, and calls `.github/workflows/release.yml`:

1. `scripts/release-plan.ts` reads the version tags and the labels on every PR merged since the latest one. The highest label wins; none means no Release. Two `release:*` labels on one PR fail the job: leave one, then re-run the job.
2. The next version bumps the latest `vX.Y.Z` tag. While on 0.x, `release:major` bumps minor; cut `1.0.0` by hand when the App is stable.
3. The image is built and pushed as `sha-<short>`, plus `1.2.3`, `1.2` and `1` for a Release. There is never a `latest`.
4. For a Release, `gh release create v1.2.3 --generate-notes` makes the tag and the GitHub Release, with notes from the PR titles since the previous tag. It runs after the push, so a failed build never leaves a tag without an image.
5. Old images are deleted (below). A failed cleanup fails the job.

Runs on `main` queue and never cancel each other, so two merges cannot compute the same version. A queued run that a newer push replaces loses nothing: the next run still reads every PR since the latest tag. The one loss is a manual tag push: if its run is still waiting when a newer merge queues behind it, GitHub cancels it, and you re-run it from the Actions tab.

The workflow uses `GITHUB_TOKEN` only: `contents: write` for the tag and Release, `packages: write` for the image and cleanup. It never names the owner or repository; the image is `ghcr.io/<owner>/<repo>`, from `github.repository` lowercased. Tags pushed with `GITHUB_TOKEN` do not start other workflows, which is why one job tags and publishes. `package.json`'s `version` stays `0.0.0`; the git tag is the version.

## Labels

GitHub copies a template's files into a new App but not its labels. `ci.yml`'s `labels` job runs on every push to `main`, in parallel with `check` and `docker` and never on a pull request, and runs `gh label create --force` for the five triage labels (`docs/agents/triage-labels.md`) and the three `release:*` labels. The list in the job is the single source of truth: a colour or description edited by hand is reset on the next push, so change a label there. Labels not on the list are never changed or deleted. It uses `GITHUB_TOKEN` with `issues: write` only.

A new App usually gets its labels with no setup: GitHub normally runs push workflows on the initial commit it makes when generating a repository from a template, and this job does not wait on `check`, which fails on that commit until `pnpm init:project` runs. GitHub does not document that trigger, and it has been reported not to fire every time, so at the latest the labels appear on the first push to `main`.

## Release by hand

`git tag v1.2.3 && git push origin v1.2.3` still works: `release.yml` runs on the tag push and publishes `1.2.3`, `1.2`, `1` and `sha-<short>` without a GitHub Release. Use it for `1.0.0` or to release a commit that no label covered.

## Retention

After each publish, `scripts/prune-images.ts` keeps the newest 3 Release images and the newest 3 sha-only images, and deletes every older one. Git tags and GitHub Releases stay forever; only the images go. Untagged images and images with a tag it does not recognise are never deleted.

Pin only a Release in an external compose file, by tag or digest (see `docker.md`). A `sha-<short>` image is a disposable test image and disappears after three more merges.

## The package

The package is created private and linked to the repository, so it inherits the repository's access. Never make it public. Pulling it needs a login: `echo $TOKEN | docker login ghcr.io -u <user> --password-stdin` with a token that has `read:packages`.
