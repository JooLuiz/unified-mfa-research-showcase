/**
 * Showcase loading for the product showcase element.
 * Role: Owns the showcase read and the stale/dedup bookkeeping around it.
 * Not in this file: Component state or rendering (src/product-showcase-element.ts), or which
 *   channel carries the read (@shared/server-events).
 * Key dependencies: @shared/catalog-events requestShowcase; @shared/server-events createServerEvents.
 * See also: src/product-showcase-element.ts.
 */

import { requestShowcase } from "@shared/catalog-events";
import { createServerEvents } from "@shared/server-events";
import type { Showcase } from "./showcase-types";

/**
 * Reads a showcase by id.
 *
 * @param apiBaseUrl - Mock API base URL.
 * @param showcaseId - Showcase identifier.
 * @returns The showcase.
 * @throws {Error} When the read is rejected. error.code holds the outcome code.
 */
export async function loadShowcaseById(apiBaseUrl: string, showcaseId: string): Promise<Showcase> {
  const transport = createServerEvents({ getApiBaseUrl: () => apiBaseUrl });
  const outcome = await requestShowcase<Showcase>(transport, showcaseId);
  if (!outcome.ok) {
    throw Object.assign(new Error(`loadShowcaseById - request failed: ${outcome.code}`), {
      code: outcome.code,
    });
  }
  return outcome.showcase;
}

/**
 * Tracks the in-flight showcase request so the component can dedup loads and ignore stale replies.
 */
export class ShowcaseRequestTracker {
  private activeAbortController?: AbortController;
  private lastLoadedShowcaseId?: string;
  private lastLoadedApiBaseUrl?: string;

  /**
   * Reports whether the given showcase was already loaded from the given API.
   */
  hasLoaded(showcaseId: string, apiBaseUrl: string): boolean {
    return (
      this.lastLoadedShowcaseId === showcaseId &&
      this.lastLoadedApiBaseUrl === apiBaseUrl
    );
  }

  /**
   * Marks a new load, aborting any previous request.
   *
   * @returns The abort controller for the new request.
   */
  begin(showcaseId: string, apiBaseUrl: string): AbortController {
    this.abort();
    this.lastLoadedShowcaseId = showcaseId;
    this.lastLoadedApiBaseUrl = apiBaseUrl;
    const abortController = new AbortController();
    this.activeAbortController = abortController;
    return abortController;
  }

  /**
   * Clears the dedup markers without aborting the in-flight request.
   */
  reset(): void {
    this.lastLoadedShowcaseId = undefined;
    this.lastLoadedApiBaseUrl = undefined;
  }

  /**
   * Aborts the in-flight request, if any.
   */
  abort(): void {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = undefined;
    }
  }
}
