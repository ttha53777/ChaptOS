import { redirect } from "next/navigation";
import { orgHref } from "@/lib/org-paths";

/**
 * /[slug]/onboarding used to be the founder's first frame (a step checklist).
 * The first-day welcome now happens on the dashboard itself (see
 * app/components/welcome-tour), so this only forwards old links there.
 */
export default async function OnboardingRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(orgHref(slug, "/"));
}
