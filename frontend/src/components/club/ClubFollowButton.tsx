"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, UserPlus, Users } from "lucide-react";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { describeError } from "@/components/shared/ListPage";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function ClubFollowButton({
  clubId,
  isAuthenticated,
  userId,
  sessionSettled = true,
}: {
  clubId: string;
  isAuthenticated: boolean;
  userId?: string | null;
  sessionSettled?: boolean;
}) {
  const queryClient = useQueryClient();
  const viewerScope = userId ?? (isAuthenticated ? "auth" : "anon");
  const statusQuery = useQuery({
    queryKey: qk.publicClubFollowStatus(clubId, viewerScope),
    queryFn: () => apiModel.publicClubFollowStatus(clubId),
    enabled: Boolean(clubId) && sessionSettled,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const toggleMut = useMutation({
    mutationFn: () => apiModel.toggleClubFollow(clubId),
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.publicClubFollowStatus(clubId, viewerScope), updated);
      void queryClient.invalidateQueries({ queryKey: qk.publicClubFollowStatus(clubId) });
      void queryClient.invalidateQueries({ queryKey: qk.publicClubDetail(clubId) });
      void queryClient.invalidateQueries({ queryKey: qk.publicClubs() });
      void queryClient.invalidateQueries({ queryKey: qk.clubs() });
      void queryClient.invalidateQueries({ queryKey: qk.home("public-clubs") });
      toast.success(
        updated.following
          ? "Đã theo dõi câu lạc bộ."
          : "Đã bỏ theo dõi câu lạc bộ.",
      );
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const following = Boolean(statusQuery.data?.following);
  const followersCount = statusQuery.data?.followersCount ?? 0;

  const handleClick = () => {
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập để theo dõi câu lạc bộ.");
      return;
    }
    toggleMut.mutate();
  };

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={toggleMut.isPending}
        onClick={handleClick}
        aria-pressed={following}
        className={cn(
          "group relative inline-flex h-10 items-center gap-1.5 overflow-hidden rounded-lg border px-3.5 text-xs font-bold ring-1 ring-inset transition-colors disabled:opacity-60",
          following
            ? "border-primary/35 bg-primary/10 text-primary ring-primary/10 hover:bg-primary/15"
            : "border-primary/25 bg-card text-foreground ring-primary/10 hover:border-primary/45 hover:bg-accent/55 hover:text-primary",
        )}
      >
        <VjuButtonOrnament variant="pill" tone="onLight" />
        <span className="relative z-10 inline-flex items-center gap-1.5">
          {following ? <Check size={14} /> : <UserPlus size={14} />}
          <span>{following ? "Đang theo dõi" : "Theo dõi CLB"}</span>
        </span>
      </button>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground tabular-nums">
        <Users size={13} className="text-primary" />
        <span>{followersCount} người theo dõi</span>
      </span>
    </div>
  );
}
