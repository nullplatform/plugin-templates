# {{ .Name }}

A nullplatform **scope** — a place the platform deploys applications to — as a
**package**. The scope, every lifecycle action and its plan are declared in
code with `defineScope` from `@nullplatform/plugin/scope`, and each action is
a TypeScript function. `np package publish` registers the definition,
`np package install` offers its scope type at an NRN, and
`np package configure` says which agent runs it in a place.

Creating a scope provisions nothing for the workload: that happens on the
deployment actions.

## What to edit

| File | What it is |
|---|---|
| `src/schema.ts` | the specification: its selectors, the attributes (the inputs the user sets, in `required` with defaults, and the outputs a deployment reports) and the console form |
| `src/scope.ts` | `defineScope`: the package (from `package.json`), the handler of every action, and the components of `installed.ts` |
| `src/installed.ts` | what the platform creates around the scope: its scope type on install, a place's channel on configure |
| `src/plans.ts` | each action's title, description and **plan** (stages + steps) on the console's timeline |
| `src/target.ts` | `create-scope` / `delete-scope`: the target's footprint |
| `src/deployment.ts` | `start-initial` / `start-blue-green` / `switch-traffic` / `finalize-blue-green` / `rollback-deployment` / `delete-deployment` |
| `src/logs.ts` | `log:read`: the workload's logs, as data |
| `src/index.ts` | what the agent runs: `await main(scope)` |
| `src/local.ts` | the same, with in-memory ports: nothing reaches the platform |
| `test/` | one `run()` per action against the documents in `test/fixtures/`: steps, results, the platform's requests |

The body of every `context.trace.step(...)` is a placeholder for your infrastructure.

## Develop

```bash
np package test                                       # every action in-process, no platform
np package run typecheck
np package run describe                                   # the manifest np package publish sends
np package run local                                      # answer test/fixtures/create-scope.json locally
np package run local test/fixtures/start-initial.json     # …or any other document
np package dev                                      # browser dev UI: pick a run, edit the document, run it
```

## Publish, install, configure, run

Each command is run once at its level:

```bash
export NP_API_KEY=...
export NRN=organization=…:account=…:namespace=…

# once per version: build + push the image, register the specification and its actions
np package publish --nrn $NRN --dry-run     # what it would do, and what it leaves to install and configure
np package publish --nrn $NRN

# once per NRN: offers the scope type there and below
np package install {{ .Slug }} --nrn $NRN

# once per place (an NRN and its dimensions): which agent runs its actions
np package configure {{ .Slug }} --nrn $NRN \
  --set channel.selector.package={{ .Slug }} --set channel.selector.local=$USER

# a real agent on this machine, tagged package:{{ .Slug }} and local:<you>, spawns the worker image
np package run

# what each command created, and why something failed
np package status {{ .Slug }} --nrn $NRN
```

Then create a scope of this type in the console and deploy to it: while
`np package run` is up, the actions run on your machine, and each deployment's
page shows the plan's stages with what every step said.

- The tags of `channel.selector` are the tags of the agent that answers the place. For one in a
  cluster, give its tags instead of `package` and `local`.
- Give every place of an NRN dimensions (`--dimensions environment=production`), or none: two places that
  cover one scope run every action twice.
- A new version reaches a place in two steps: `np package install {{ .Slug }} --nrn $NRN --version <v>`,
  then `np package configure` again.

Cutting a GitHub Release runs `.github/workflows/release.yml`, which publishes
the version from CI (secret `NULLPLATFORM_API_KEY`, variable `NP_NRN`). A
release moves no installation: install and configure are yours.

New to the code? Read `AGENTS.md`.
