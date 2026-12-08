import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // `projects` is Vitest's option name.
    // ast-grep-ignore: glossary-avoided-terms
    projects: [
      {
        test: {
          name: "unit",
          // Not a US zone, so schedule tests prove they never depend on the machine's own zone.
          env: { TZ: "Asia/Tokyo" },
          include: ["**/*.test.ts", "**/*.test.tsx"],
          exclude: ["node_modules/**", ".next/**", ".claude/worktrees/**", "e2e/**"],
        },
      },
    ],
  },
});
