/**
 * The values the package was configured with where a service is. The platform
 * keeps each place's record, with the ids of what configure wrote. The nearest
 * place that covers the service decides: by NRN first, then by dimensions.
 */

import type { Context } from "@nullplatform/plugin";

interface Place {
  package_id: string;
  dimensions: Record<string, string>;
  resources?: Array<{ name: string; id: string }> | null;
}
interface Where {
  entity_nrn?: string;
  package?: { id?: string };
  service: { id: string; dimensions?: Record<string, unknown> };
}

/** An NRN and the ones above it, the nearest first. */
export const upwards = (nrn: string): string[] => {
  const parts = nrn.split(":");
  return parts.map((_, index) => parts.slice(0, parts.length - index).join(":"));
};

const covers = (place: Place, dimensions: Record<string, unknown>): boolean => Object.entries(place.dimensions ?? {}).every(([name, value]) => dimensions[name] === value);

/** The values of one `provider` component of the package, by its name in installed.ts. Nothing when the place gave none. */
export async function valuesOf<Values extends object>(component: string, input: Where, context: Context): Promise<Partial<Values>> {
  const packageId = input.package?.id;
  if (!input.entity_nrn || !packageId) {
    return {};
  }
  const dimensions = input.service.dimensions ?? {};
  for (const nrn of upwards(input.entity_nrn)) {
    const { results = [] } = (await context.api.package_configurations.get<{ results: Place[] }>({ nrn, limit: 100 })) ?? {};
    const [place] = results
      .filter((one) => one.package_id === packageId && covers(one, dimensions))
      .sort((a, b) => Object.keys(b.dimensions).length - Object.keys(a.dimensions).length);
    if (place) {
      const recorded = place.resources?.find((resource) => resource.name === component);
      return recorded ? ((await context.api.provider(recorded.id).get<{ attributes?: Values }>()).attributes ?? {}) : {};
    }
  }
  return {};
}
