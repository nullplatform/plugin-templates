/**
 * What the platform creates around the scope, and which command creates it.
 * Publish creates what every installation shares: the specification and its
 * actions (scope.ts). Install creates what is of one NRN: the scope type that
 * offers the scope there. Configure creates what is of one place (an NRN and
 * its dimensions): the channel that takes its actions to an agent.
 */

import { component } from "@nullplatform/plugin";
import manifest from "../package.json" with { type: "json" };

/** The specification defineScope publishes, by the name it gives it: the package's. */
const specification = { ref: `service_specification/${manifest.name}` };

/**
 * Install: what makes the scope creatable in the console, where the package
 * is installed and below. It is a component of its own because `scopeType`
 * in defineScope (SDK 0.6.0) names the scope type as the specification, and
 * publish refuses two components with one name.
 */
export const scopeType = component(
  "scope_type",
  "scope-type",
  {
    name: "{{ .Name }}",
    description: "Deploy applications to {{ .Name }}",
    type: "custom",
    status: "active",
    nrn: "${nrn}",
    provider_type: "service",
    provider_id: specification,
  },
  { phase: "install" },
);

/** Configure: what takes the place's actions to an agent, found by the tags of `--set channel.selector.<tag>=<value>`. */
export const channel = component(
  "notification_channel",
  "channel",
  {
    nrn: "${nrn}",
    type: "agent",
    // What the channel is found by on the next configure: one for each place.
    description: `np-package ${manifest.name} \${dimensions}`,
    // The scope's actions, and what the platform asks about a running scope (logs, metrics).
    source: ["service", "telemetry"],
    configuration: {
      api_key: "${api_key}",
      // Every tag here must be a tag of the agent. `np package run` gives its agent package:<slug> and local:<user>.
      selector: "${values.channel.selector}",
      command: {
        type: "package-exec",
        data: {
          package: manifest.name,
          cmdline: `/app/packages/${manifest.name}/entrypoint`,
          environment: { NP_ACTION_CONTEXT: "${NOTIFICATION_CONTEXT}", NP_PLUGIN: manifest.name },
        },
      },
    },
    // Only this package's scopes, and only the ones of this place.
    filters: {
      $and: [
        { $or: [{ "service.specification.slug": { $eq: manifest.name } }, { "arguments.scope_provider": { $eq: specification } }] },
        "${dimensions:service.dimensions}",
      ],
    },
  },
  { phase: "configure", optional: true },
);
