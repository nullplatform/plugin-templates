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

A nullplatform **package**: the scope `{{ .Slug }}` (a deployment target),
defined with `defineScope` from `@nullplatform/plugin/scope`, with one handler
function per action, and the components the platform creates around it
(`src/installed.ts`). Nothing runs on import: `src/index.ts` is
`await main(scope)` — `--describe` prints the manifest, a document in
`NP_ACTION_CONTEXT` is answered once, otherwise it serves the agent's gRPC
protocol until SIGTERM. `src/local.ts` is the same with in-memory ports.
`Dockerfile` compiles `src/index.ts` to one binary.

## File map

```
src/schema.ts       the specification: selectors, attributes schema, console form (uiSchema), handler input types
src/scope.ts        defineScope({ package, specification, assetType, components, actions })
src/installed.ts    component(...): the scope type (phase install), a place's channel (phase configure)
src/plans.ts        each action's title, description and plan (stages + steps)
src/target.ts       create-scope / delete-scope
src/deployment.ts   start-initial / start-blue-green / switch-traffic / finalize-blue-green / rollback-deployment / delete-deployment
src/logs.ts         log:read
src/index.ts        await main(scope): the real ports
src/local.ts        await main(scope, { fetch: recordingPlatform().fetch, tracing: noopTracing })
test/fixtures/      the documents the platform sends each action, as the agent delivers them
test/*.test.ts      run(scope, fixture.notification, { with }) from @nullplatform/plugin/testing
Dockerfile          worker image, non-root; entrypoint /app/packages/{{ .Slug }}/entrypoint
mise.toml           describe · test · typecheck · build · local · dev · build:image · run · publish:image
```

## Rules

- **Each command creates its part.** `np package publish` creates what every
  installation shares (the specification and its actions); `install` what is
  of one NRN (the scope type: a component with `phase: "install"`);
  `configure` what is of one place, an NRN and its dimensions (the channel:
  `phase: "configure"`, its selector from `--set channel.selector.<tag>=<value>`).
  `${dimensions}` and `${values…}` are only known on configure. A component's
  `name` is unique in the package. Anything the platform does not create (a
  bucket, a namespace in a cluster) is a task in `mise.toml` named by a hook:
  `hooks: { afterInstall: [task("<name>")] }`, with `task` from
  `@nullplatform/plugin`.
- **The scope type is a component, not `scopeType`.** It is declared in
  `src/installed.ts` with a name of its own and created by install.
  `defineScope({ scopeType })` would name it as the specification, and publish
  refuses two components with one name.
- **The console form is `required`.** The scope form shows exactly the
  properties listed in `schema.required`, laid out by `schema.uiSchema`. Give
  every input a default.
- **Every action has a plan, in stages.** `narration` in `plans.ts` names the
  steps each action runs, grouped into stages with titles. Step keys
  (letters, digits, `-`, `_`, `.`) are the exact `context.trace.step` names.
  The console's deployment timeline shows one station per stage.
- **Steps tell what happened.** `context.trace.step(key, (step) => …)`: call
  `step.explain({ what, why })` with the facts, `step.link(...)` for somewhere
  to go, `step.output(name, value)` for data worth keeping.
  `context.trace.explain(...)` is the run's own story. Silent when tracing is
  off; the step still runs.
- **A scope provisions nothing on create.** `create-scope` builds the target's
  footprint; the workload lands on the deployment actions.
- **Traffic is reported, not returned.** `switch-traffic` calls
  `context.api.deployment(id).patch({ strategy_data: { switched_traffic } })`;
  the platform does not read it off the results.
- **Telemetry actions return exactly their shape.** `log:read` returns
  `{ results: [{ message, datetime }] }` and nothing else; it has no lifecycle.
- **Tests are `run()`.** `await run(scope, startInitial.notification, { with })`
  returns `{ success, data, failure, requests, logs, steps }`; `with` lays
  fields over the document's payload.
- **Handlers are idempotent.** The platform retries; a second run must find the
  work done and succeed.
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
