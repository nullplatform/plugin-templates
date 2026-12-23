/**
 * What the package brings beside its service, and which command creates it.
 * Publish creates what every installation shares: the form a place's
 * settings are written against. Configure creates what is of one place (an
 * NRN and its dimensions): its settings, and the channel that takes its
 * actions to an agent. Install creates nothing here: it makes the package
 * available at an NRN.
 */

import { component, ref } from "@nullplatform/plugin";
import manifest from "../package.json" with { type: "json" };

/** Publish: the form of a place's settings. */
export const settingsForm = component("provider_specification", "settings-form", {
  name: "{{ .Name }}: settings",
  description: "How {{ .Name }} behaves in a place",
  visible_to: ["${nrn}"],
  allow_dimensions: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      // Edit: what differs from place to place. Never a secret: whoever reads the place reads it.
      domain: { type: "string", title: "Domain", description: "The domain the endpoints of this place are under" },
    },
  },
});

/** Configure: the place's settings, given as `--set settings.domain=<value>`. A place that gives none has none. */
export const settings = component(
  "provider",
  "settings",
  { nrn: "${nrn}", specification_id: ref(settingsForm), dimensions: "${dimensions}", attributes: "${values.settings}" },
  { phase: "configure", optional: true },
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
    source: ["service"],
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
    // Only this package's services, and only the ones of this place.
    filters: { $and: [{ "service.specification.slug": manifest.name }, "${dimensions:service.dimensions}"] },
  },
  { phase: "configure", optional: true },
);
