import { ClubMailPageView } from "@/components/mail/ClubMailPageView";

export default async function ClubMailPage({
  params,
}: {
  params: Promise<{ clubId: string }>;
}) {
  const { clubId } = await params;
  return <ClubMailPageView clubId={clubId} />;
}
