import { describe, expect, test } from "bun:test";
import { run } from "@nullplatform/plugin/testing";
import manifest from "../package.json" with { type: "json" };
import { connectNarration, serviceNarration } from "../src/plans";
import service from "../src/service";
import connectCreate from "./fixtures/connect-create.json" with { type: "json" };
import connectDelete from "./fixtures/connect-delete.json" with { type: "json" };
import create from "./fixtures/create.json" with { type: "json" };
import remove from "./fixtures/delete.json" with { type: "json" };
import update from "./fixtures/update.json" with { type: "json" };

// run() answers one payload the way the worker does — same routes, same
// lifecycle — with an in-memory platform, and returns what came of it: the
// answer's data or failure, every platform request, the logs and the steps.
// Each fixture is a document as the agent delivers it; run() takes its payload.
const keys = (narration: { plan: { steps: Array<{ key: string }> } }) => narration.plan.steps.map((step) => step.key);
// What the worker wrote to the platform: the reads (a place's settings) carry no body.
const bodies = (result: { requests: Array<{ body?: unknown }> }) => result.requests.map((request) => request.body).filter((body) => body !== undefined);
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

/** The platform, answering with the places the package was configured for and the settings each wrote. */
const platform = (places: Array<{ nrn: string }>, values: Record<string, object>) => async (request: Request): Promise<Response> => {
  const url = new URL(request.url);
  const [, first, id = ""] = url.pathname.split("/");
  if (first === "package_configurations") {
    return json({ results: places.filter((place) => place.nrn === url.searchParams.get("nrn")) });
  }
  return json(first === "provider" ? { id, attributes: values[id] } : {});
};
const place = (nrn: string, dimensions: object, settingsId: string, package_id = "pkg-1") => ({ nrn, dimensions, package_id, resources: [{ name: "settings", id: settingsId }] });

describe("{{ .Name }}", () => {
  test("the package is package.json's", () => {
    expect(service.package).toMatchObject({ name: manifest.name, version: manifest.version, description: manifest.description });
  });

  test("create provisions the dependency and writes back its endpoint", async () => {
    const result = await run(service, create.notification);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ endpoint: "svc-1.{{ .Slug }}.internal" });
    expect(result.steps.map((step) => step.key)).toEqual(keys(serviceNarration.create));
    expect(bodies(result)).toEqual([
      { status: "in_progress" },
      { messages: [{ level: "info", message: "ready at svc-1.{{ .Slug }}.internal" }] },
      { status: "success", results: { endpoint: "svc-1.{{ .Slug }}.internal" } },
    ]);
  });

  test("the nearest place that covers the service says its settings: never another package's, nor another environment's", async () => {
    const places = [
      place("organization=1:account=2", {}, "account"),
      place("organization=1:account=2:namespace=3", { environment: "prod" }, "production"),
      place("organization=1:account=2:namespace=3", { environment: "dev" }, "development"),
      place("organization=1:account=2:namespace=3:application=4", {}, "other", "another-package"),
    ];
    const respond = platform(places, { account: { domain: "shared.example.com" }, production: { domain: "prod.example.com" }, development: { domain: "dev.example.com" } });
    const production = await run(service, create.notification, { with: { service: { dimensions: { environment: "prod" } } }, respond });
    expect(production.data).toEqual({ endpoint: "svc-1.prod.example.com" });
    const elsewhere = await run(service, create.notification, { with: { service: { dimensions: { environment: "staging" } } }, respond });
    expect(elsewhere.data).toEqual({ endpoint: "svc-1.shared.example.com" });
  });

  test("update applies the new size", async () => {
    const result = await run(service, update.notification);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({});
    expect(result.steps.map((step) => step.key)).toEqual(keys(serviceNarration.update));
  });

  test("delete removes what create provisioned, and succeeds when there is nothing", async () => {
    const provisioned = await run(service, remove.notification, { with: { service: { attributes: { endpoint: "svc-1.{{ .Slug }}.internal" } } } });
    expect(provisioned.success).toBe(true);
    expect(provisioned.steps.map((step) => step.key)).toEqual(keys(serviceNarration.delete));
    expect((await run(service, remove.notification)).success).toBe(true);
  });
});

describe("connect link", () => {
  test("create exports a connection url for the linked application", async () => {
    const result = await run(service, connectCreate.notification);
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ connection_url: "tcp://np-lnk-9f2a@svc-1.{{ .Slug }}.internal" });
    expect(result.steps.map((step) => step.key)).toEqual(keys(connectNarration.create));
    expect(result.requests.at(-1)?.path).toBe("/link/lnk-9f2a/action/act-4");
  });

  test("before the service is ready the link fails with a retryable error", async () => {
    const result = await run(service, connectCreate.notification, { with: { service: { attributes: { endpoint: "" } } } });
    expect(result.success).toBe(false);
    expect(result.failure).toMatchObject({ code: "SERVICE_NOT_READY", retryable: true });
  });

  test("delete revokes the access", async () => {
    const result = await run(service, connectDelete.notification);
    expect(result.success).toBe(true);
    expect(result.steps.map((step) => step.key)).toEqual(keys(connectNarration.delete));
  });
});

describe("what the package publishes", () => {
  const described = service.manifest();
  const namesOf = (phase: string) => described.components.filter((one) => (one.phase ?? "publish") === phase).map((one) => one.name);

  test("each command creates its part: publish what is shared, configure what is of a place", () => {
    expect(namesOf("publish")).toEqual(expect.arrayContaining(["worker-image", manifest.name, "connect", "settings-form"]));
    expect(namesOf("install")).toEqual([]);
    expect(namesOf("configure")).toEqual(["settings", "channel"]);
  });

  test("a name is said once: the platform keeps a record by its component's name", () => {
    const names = described.components.map((one) => one.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
