import { ClubInviteLandingView } from "@/components/club/ClubInviteLandingView";

export default async function ClubInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ClubInviteLandingView token={token} />;
}
