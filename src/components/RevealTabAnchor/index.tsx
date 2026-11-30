import { useEffect } from "react";
import { useLocation } from "@docusaurus/router";
import useIsBrowser from "@docusaurus/useIsBrowser";

function tabForAnchor(anchor: HTMLElement): HTMLElement | null {
  const panel = anchor.closest<HTMLElement>("[role='tabpanel']");
  if (!panel?.hidden) {
    return null;
  }

  const container = panel.closest<HTMLElement>(".tabs-container");
  if (!container) {
    return null;
  }

  const panels = Array.from(
    container.querySelectorAll<HTMLElement>("[role='tabpanel']"),
  );
  const tabs = Array.from(
    container.querySelectorAll<HTMLElement>("[role='tab']"),
  );
  return tabs[panels.indexOf(panel)] ?? null;
}

function revealHashTarget(): void {
  const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  if (!id) {
    return;
  }

  const anchor = document.getElementById(id);
  if (!anchor) {
    return;
  }

  // Opening a closed tab rewrites the query string. That must not run this
  // again, or a hash inside the other tab would switch the user back.
  tabForAnchor(anchor)?.click();

  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView();
  });
}

export default function RevealTabAnchor(): null {
  const isBrowser = useIsBrowser();
  const { hash } = useLocation();

  useEffect(() => {
    if (!isBrowser) {
      return;
    }
    revealHashTarget();
  }, [isBrowser, hash]);

  return null;
}
