/**
 * Promotional banner remote for catalog promotion intents.
 * Role: Renders a banner and publishes catalog.promotion-applied to the host shell when applied.
 * Not in this file: The shell transport (@shared/server-events) or PLP filter ownership.
 * Key dependencies: @shared/server-events createServerEvents; @shared/catalog-events (promotion intent
 *   and the banner read). The host passes its shell transport as the `transport` prop; the promotion
 *   intent is published on it, and the read uses it too.
 * See also: @shared/catalog-events createCatalogEvents.
 */

import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createServerEvents } from "@shared/server-events";
import { createCatalogEvents, requestBanner } from "@shared/catalog-events";
import "./styles.css";

/**
 * @param {{ request: Function } | undefined} transport - Host transport, if the host passed one.
 * @param {string} apiBaseUrl - Mock API base URL for the banner's own transport.
 * @returns {{ request: Function }} Transport for the banner read.
 */
function resolveReadTransport(transport, apiBaseUrl) {
  return transport || createServerEvents({ getApiBaseUrl: () => apiBaseUrl });
}

function PromotionalBannerView({ banner, bannerId, apiBaseUrl, transport }) {
  const [bannerData, setBannerData] = useState(banner || null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const catalogEvents = useMemo(() => (transport ? createCatalogEvents(transport) : null), [transport]);

  useEffect(() => {
    if (banner) {
      setBannerData(banner);
      setIsLoading(false);
      setLoadError(null);
      return undefined;
    }

    if (!bannerId || (!apiBaseUrl && !transport)) {
      setBannerData(null);
      return undefined;
    }

    let isActive = true;
    setIsLoading(true);
    setLoadError(null);

    requestBanner(resolveReadTransport(transport, apiBaseUrl), bannerId).then((outcome) => {
      if (!isActive) {
        return;
      }
      if (outcome.ok) {
        setBannerData(outcome.banner);
      } else {
        console.warn("PromotionalBannerView - error");
        console.warn(outcome);
        setLoadError(outcome);
        setBannerData(null);
      }
      setIsLoading(false);
    });

    return () => {
      isActive = false;
    };
  }, [banner, bannerId, apiBaseUrl, transport]);

  if (isLoading && !bannerData) {
    return <section className="banner-card">Loading banner...</section>;
  }

  if (loadError || !bannerData) {
    return <section className="banner-card">No banner available.</section>;
  }

  const handleApplyPromotion = () => {
    catalogEvents?.publishPromotionApplied({ filters: bannerData.filters || {} });
  };

  return (
    <section className="banner-card">
      <h2>{bannerData.title}</h2>
      <img
        src={bannerData.imageUrl}
        alt={bannerData.title}
        className="banner-image-clickable"
        onClick={handleApplyPromotion}
      />
      <strong>Shop the Collection</strong>
      <button className="banner-action" onClick={handleApplyPromotion}>
        View Promotion
      </button>
    </section>
  );
}

export function mountPromotionalBanner(containerElement, props) {
  const root = createRoot(containerElement);
  root.render(
    <PromotionalBannerView
      banner={props.banner}
      bannerId={props.bannerId}
      apiBaseUrl={props.apiBaseUrl}
      transport={props.transport}
    />,
  );

  return () => {
    root.unmount();
  };
}
