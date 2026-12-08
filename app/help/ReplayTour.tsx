"use client";

import { useChapter } from "../context/ChapterContext";
import { PaperIcon } from "../components/paper/PaperIcon";
import { REPLAY_PARAM } from "../components/welcome-tour/stops";
import { orgHref } from "@/lib/org-paths";

/**
 * "Take the tour again": replays the dashboard's first-day welcome tour. Only
 * for someone signed into an org (Help is public, so signed-out readers get
 * nothing). A plain link, not next/link, so the dashboard mounts with the
 * param already in the URL.
 */
export function ReplayTour() {
  const { currentUser } = useChapter();
  const slug = currentUser?.org?.slug;
  if (!slug) return null;
  return (
    <p className="hc-replay">
      New here, or lost your way around {currentUser?.org?.name}?{" "}
      <a href={`${orgHref(slug, "/")}?${REPLAY_PARAM}=1`}>
        Take the tour again <PaperIcon name="arrow-r" className="hc-ic" />
      </a>
    </p>
  );
}
