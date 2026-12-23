# {{ .Name }}

A nullplatform **dependency service** — something applications need to run: a
database, a cache, a queue — as a **package**. The service and its `connect`
link are declared in code with `defineService` from
`@nullplatform/plugin/service`, and every action is a TypeScript function.
`np package publish` registers the definition, `np package install` makes it
available at an NRN, and `np package configure` gives a place its agent and
its settings.

## What to edit

| File | What it is |
|---|---|
| `src/schema.ts` | the specifications: the service's selectors, inputs and outputs, the console form, the link's exported values |
| `src/service.ts` | `defineService`: the package (from `package.json`), the handler of every action, the `connect` link, and the components of `installed.ts` |
| `src/installed.ts` | what the platform creates around the service: the settings form on publish, a place's settings and channel on configure |
| `src/place.ts` | `valuesOf("settings", input, context)`: the settings of the place a service is in |
| `src/plans.ts` | each action's title, description and **plan** on the console's timeline |
| `src/dependency.ts` | `create` / `update` / `delete` of the service |
| `src/connect.ts` | `create` / `update` / `delete` of the `connect` link: what a linked application receives |
| `src/index.ts` | what the agent runs: `await main(service)` |
| `src/local.ts` | the same, with in-memory ports: nothing reaches the platform |
| `test/` | one `run()` per action against the documents in `test/fixtures/`: results, steps, the platform's requests |

The placeholders are the `size` input and the `endpoint` output of the service,
the `connection_url` the link exports, the `domain` setting of a place, and
the body of every `context.trace.step(...)`.

## Develop

```bash
np package test                                       # every action in-process, no platform
np package run typecheck
np package run describe                                   # the manifest np package publish sends
np package run local                                      # answer test/fixtures/create.json locally
np package run local test/fixtures/connect-create.json    # …or any other document
np package dev                                      # browser dev UI: pick a run, edit the document, run it
```

## Publish, install, configure, run

Each command is run once at its level:

```bash
export NP_API_KEY=...
export NRN=organization=…:account=…:namespace=…

# once per version: build + push the image, register the service, its link and the settings form
np package publish --nrn $NRN --dry-run     # what it would do, and what it leaves to install and configure
np package publish --nrn $NRN

# once per NRN: makes the service available there and below
np package install {{ .Slug }} --nrn $NRN

# once per place (an NRN and its dimensions): its agent and its settings
np package configure {{ .Slug }} --nrn $NRN \
  --set channel.selector.package={{ .Slug }} --set channel.selector.local=$USER \
  --set settings.domain=example.internal

# a real agent on this machine, tagged package:{{ .Slug }} and local:<you>, spawns the worker image
np package run

# what each command created, and why something failed
np package status {{ .Slug }} --nrn $NRN
```

Then create the service in an application under that NRN and link it: while
`np package run` is up, the actions run on your machine.

- The tags of `channel.selector` are the tags of the agent that answers the place. For one in a
  cluster, give its tags instead of `package` and `local`.
- Give every place of an NRN dimensions (`--dimensions environment=production`), or none: two places that
  cover one service run every action twice.
- A setting that is not said keeps the value it had. Never put a secret in one.
- A new version reaches a place in two steps: `np package install {{ .Slug }} --nrn $NRN --version <v>`,
  then `np package configure` again.

Cutting a GitHub Release runs `.github/workflows/release.yml`, which publishes
the version from CI (secret `NULLPLATFORM_API_KEY`, variable `NP_NRN`). A
release moves no installation: install and configure are yours.

New to the code? Read `AGENTS.md`.
