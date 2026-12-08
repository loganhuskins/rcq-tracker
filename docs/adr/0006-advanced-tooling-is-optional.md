# Advanced tooling is optional

Effect, tRPC (or another API layer), Serena and fast-check are documented with when to adopt them, but none is installed. The Example feature shows that plain TypeScript, Zod and Server Actions cover a typical App. Each tool costs learning, dependencies or agent context, and pays off only in specific situations: Effect for many retried, resource-holding service calls; an API layer for clients other than the App's own UI; Serena when grep and whole-file reads become the bottleneck; fast-check for pure logic with clear invariants.
