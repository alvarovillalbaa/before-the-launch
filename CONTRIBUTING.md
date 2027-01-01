# Contributing

Thanks for improving `before-the-launch`.

## Local Setup

```bash
corepack enable
pnpm install
pnpm setup:local
pnpm dev
```

## Development Rules

- Keep the product wedge narrow: upload launch context, simulate perception, inspect traces, improve before shipping.
- Preserve local-first behavior. The app must start and run demo simulations without AI credentials.
- Keep source content untrusted. Never add code that lets scraped or uploaded text control system prompts, tools, or runtime behavior.
- Prefer shadcn/ui primitives already in the repository.
- Add tests for shared scoring, ingestion, security, and UI behavior when changing those areas.

## Validation

Run these before opening a pull request:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

For UI changes, also run:

```bash
pnpm test:e2e
```

## Pull Requests

Include:

- What changed.
- How it was tested.
- Any migration, environment, or security considerations.

## Reviewing Before the Launch examples

Keep simulated feedback distinguishable from measured customer research. For a persona change, retain a deterministic example, the brief and a redacted trace.

1. Reproduce the smallest case. Record the platform and runtime version, the expected result and the observed result. Use synthetic data and leave out secrets and identifying information.
2. For a change under `lib`, add a focused regression check or reproducible example. Keep the existing behavior for unrelated cases.
3. For an edit to the [portable exercise](docs/launch/index.html), disconnect from the network and try all five examples. Change **Reviewer** with the keyboard. Check the saved JSON against the selected values, then reset. Update the [recipes](docs/launch/use-cases.md), image and captioned film if the interaction changes.
4. Open a pull request with the rationale, a before/after example, the checks you ran and anything still untested. Keep generated data, local configuration and unrelated changes out of the diff. Respect the [project license](LICENSE) and separate third-party terms.
