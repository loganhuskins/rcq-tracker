# GitHub Pages

Every push to `main` that passes the `check` job runs the `deploy-pages` job in `.github/workflows/ci.yml`. It builds the export and publishes `out/` to GitHub Pages. A pull request never deploys.

## What the job does

1. Reads `base_path` from `actions/configure-pages`: `/<repository>` for a project site at `https://<owner>.github.io/<repository>/`, empty for a user site or a custom domain.
2. Runs `pnpm build` with that value as `BASE_PATH`, which Next.js inlines into every link and asset URL.
3. Writes an empty `out/.nojekyll`. Without it Pages runs Jekyll, which drops the `_next` folder that holds the scripts and styles.
4. Uploads `out/` with `actions/upload-pages-artifact` and `include-hidden-files: true`, because the upload skips dot files by default and would drop `.nojekyll`.
5. Deploys it with `actions/deploy-pages`.

The job asks for `pages: write` and `id-token: write` on top of `contents: read`, and runs in the `github-pages` environment.

## What you do once

Setup does not change repository settings. Before the first deploy:

1. In the repository on GitHub, open Settings, then Pages, and set Source to **GitHub Actions**. Until you do, `configure-pages` fails and the job stops. A private repository needs a plan that includes Pages.
2. Push to `main`. The deployment's address shows on the job and in the repository's Deployments.

### A custom domain

1. In Settings, Pages, enter the domain under Custom domain.
2. At your DNS provider add the record GitHub shows: a `CNAME` to `<owner>.github.io` for a subdomain, or the `A` and `AAAA` records GitHub lists for an apex domain. Turn on Enforce HTTPS once the certificate is ready.
3. Push again, or re-run the job. `base_path` is empty on a custom domain, so the site builds for the root.

You add no `CNAME` file: with the Actions source, the domain setting alone decides it.

## Checking it locally

The export is the same one `pnpm build` makes. To see the project-site layout, build and serve it under the repository path, then run the browser tests the same way:

```sh
BASE_PATH=/<repository> pnpm build
BASE_PATH=/<repository> pnpm preview    # http://localhost:3000/<repository>/
BASE_PATH=/<repository> pnpm test:e2e
```
