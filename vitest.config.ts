import { defineConfig } from "vitest/config";

const exclude = [
  "node_modules/**",
  ".next/**",
  ".claude/worktrees/**",
  "e2e/**",
  // The overlays are tested inside a set-up App (`pnpm test:setup`), as tsc, Oxlint and Fallow
  // check them there.
  "src/setup/static/**",
  "src/setup/github-pages/**",
];

export default defineConfig({
  test: {
    // `projects` is Vitest's option name.
    // ast-grep-ignore: glossary-avoided-terms
    projects: [
      {
        test: {
          name: "unit",
          include: ["**/*.test.ts", "**/*.test.tsx"],
          exclude: [...exclude, "**/*.integration.test.ts", "**/*.setup.test.ts"],
        },
      },
      {
        // Slow fresh-copy runs; `pnpm test:setup` only, never `check` or `check:full`.
        test: {
          name: "setup",
          include: ["**/*.setup.test.ts"],
          exclude,
          testTimeout: 30 * 60 * 1000,
        },
      },
      {
        test: {
          name: "integration",
          include: ["**/*.integration.test.ts"],
          exclude,
        },
      },
    ],
  },
});
