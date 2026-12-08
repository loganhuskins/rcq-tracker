# Coding standards

`/code-review` reviews against this file. The compiler and Oxlint enforce what they can; the rest is review.

## Types

- Model the domain with explicit types. Name them in the Template's vocabulary (`GLOSSARY.md`), not `Data` or `Item`.
- Model states that exclude each other as a discriminated union, not a bag of optional fields. A Task is `open` or `done`; represent that, not two booleans.
- Return expected failures as a discriminated-union result (`{ ok: true, ... } | { ok: false, ... }`) instead of throwing. Throw only for bugs.
- Handle every union exhaustively. End a `switch` with a `default` that assigns the value to `never`, so adding a variant breaks the build.
- `tsconfig.json` has every strict flag on, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Do not relax one without recording why.

## Boundaries

- Validate everything that crosses a boundary with Zod: form data, Server Action input, environment variables, request bodies, anything read from outside the process. Parse once at the edge and pass typed values inward.
- Derive types from the schema (`z.infer`) rather than writing them twice.
- One exception: the setup command (`pnpm init:project`: `scripts/init-project.ts` and the `src/lib/` modules it imports) must run with no installed dependencies, so it validates `package.json` and `config/setup.json` by hand with type guards instead of Zod.

## Forbidden

- No `as` type assertions (except `as const`). Narrow with a check, a type guard or a Zod parse instead.
- No `any`. Use `unknown` and narrow it.
- No suppression comments: no `@ts-ignore`, `@ts-expect-error`, `eslint-disable` or `oxlint-disable`. Fix the cause.
- No non-null assertions (`!`).

## Structure

- Server Components by default; add `"use client"` only where interaction requires it.
- Keep Server Actions thin: parse, call the owning module, revalidate, return a typed result.
- Read the surrounding code and follow its pattern before introducing a new one.
