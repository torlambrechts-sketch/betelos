import { OverviewPage } from "./OverviewPage";

/**
 * The Home template, action first (F21, AC80): PageHeader → PageTabs → the Needs you card (Needs us on a team) → three answer tiles →
 * main (two thirds) and side (one third). Home › Company, Home › Me and the team page Overview all use it; What changed sits in the side column.
 */
export function HomePage({ needs, tiles, main, side, children, ...head }: Omit<React.ComponentProps<typeof OverviewPage>, "header" | "summary" | "row" | "tiles"> & {
  /** The Needs you card, and anything that must sit above it (a closed-period note). */ needs: React.ReactNode; tiles: React.ReactNode[];
}) {
  return <div data-template="home-page"><OverviewPage {...head} header={needs} tiles={tiles} main={main} side={side}>{children}</OverviewPage></div>;
}
