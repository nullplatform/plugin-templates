# AGENTS.md — {{ .Name }}

Rules for AI assistants and new contributors working in this package.

## Read first

- **The SDK's own guide.** `node_modules/@nullplatform/plugin/llms.txt` is the
  reference for the version this package installed: the rules, the imports,
  what a handler gets, how to test. Run `np package run install` if `node_modules`
  is not there yet. If the file is missing, read `README.md` in that same
  folder. Do not write SDK code from memory: check it there first.
- **The CLI's own help.** `np package --help`, and `--help` on each command.
  `np package publish --dry-run` shows what a publish would create.
- **This file** says only what is particular to this package.

## What this is

A nullplatform **package**: the dependency service `{{ .Slug }}` and its
`connect` link, defined with `defineService` from
`@nullplatform/plugin/service`, with one handler function per action, and the
components the platform creates around it (`src/installed.ts`). Nothing
runs on import: `src/index.ts` is `await main(service)` — `--describe` prints
the manifest, a document in `NP_ACTION_CONTEXT` is answered once, otherwise it
serves the agent's gRPC protocol until SIGTERM. `src/local.ts` is the same
with in-memory ports. `Dockerfile` compiles `src/index.ts` to one binary.

## File map

```
src/schema.ts       the service and link specifications (attributes, console form), handler input types
src/service.ts      defineService({ package, specification, components, actions, links: { connect } })
src/installed.ts    component(...): the settings form (publish), a place's settings and channel (phase configure)
src/place.ts        valuesOf(component, input, context): the settings of the place a service is in
src/plans.ts        each action's title, description and plan
src/dependency.ts   create / update / delete of the service
src/connect.ts      create / update / delete of the link
src/index.ts        await main(service): the real ports
src/local.ts        await main(service, { fetch: recordingPlatform().fetch, tracing: noopTracing })
test/fixtures/      the documents the platform sends each action, as the agent delivers them
test/*.test.ts      run(service, fixture.notification, { with }) from @nullplatform/plugin/testing
Dockerfile          worker image, non-root; entrypoint /app/packages/{{ .Slug }}/entrypoint
mise.toml           describe · test · typecheck · build · local · dev · build:image · run · publish:image
```

## Rules

- **Each command creates its part.** `np package publish` creates what every
  installation shares (the service, its link, the settings form); `install`
  makes it available at an NRN; `configure` creates what is of one place, an
  NRN and its dimensions (components with `phase: "configure"`: its settings
  from `--set settings.<key>=<value>`, its channel from
  `--set channel.selector.<tag>=<value>`). `${dimensions}` and `${values…}`
  are only known on configure. A component's `name` is unique in the package.
  Anything the platform does not create (a bucket, a namespace in a cluster)
  is a task in `mise.toml` named by a hook:
  `hooks: { afterInstall: [task("<name>")] }`, with `task` from
  `@nullplatform/plugin`.
- **A handler reads its place's settings, it is not told them.**
  `valuesOf("settings", input, context)` finds the nearest place that covers
  the service, by NRN and then by dimensions. A place that gave none answers
  `{}`: keep a default in the handler.
- **Actions live in the definition.** `actions: { create, update, delete }`
  binds the default actions; each entry is a handler, or
  `{ handler, title, description, plan }`. A custom action is an entry with its
  `specification` (its `action_specification` body: `parameters`, `results`).
  While the specification uses its default actions, all three need a handler,
  and the definition throws before anything is published if one is missing; a
  link's the same.
- **Every action has a plan.** `plans.ts` names the steps each action runs,
  under a titled stage; step keys (letters, digits, `-`, `_`, `.`) are the exact
  `context.trace.step` names. That is what the console's timeline shows.
- **Steps tell what happened.** `context.trace.step(key, (step) => …)`: call
  `step.explain({ what, why })` with the facts, `step.link(...)` and
  `step.output(...)` when there is somewhere to go or data worth keeping;
  `context.trace.explain(...)` is the run's own story. `context.log` (`debug`,
  `info`, `warn`, `error`) is the live log; each line at info and above is
  posted to the action. Never `console.log` inside a handler.
- **Tests are `run()`.** `await run(service, create.notification, { with })`
  returns `{ success, data, failure, requests, logs, steps }`; `with` lays
  fields over the document's payload.
- **Handlers are idempotent.** The platform retries; a second `create` or
  `delete` must find the work done and succeed.
- **Local runs are an entry point, not a mode.** No environment variable makes
  a run local: `src/local.ts` passes the in-memory ports. The image runs
  `src/index.ts`.

## Verify

```bash
np package test
np package run typecheck
np package run describe
np package run local
```
