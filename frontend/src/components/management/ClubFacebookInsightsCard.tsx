"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import {
  AlertTriangle,
  BarChart3,
  ExternalLink,
  Heart,
  MessageCircle,
  RefreshCw,
  Repeat2,
  Settings,
  Share2,
  Users,
} from "lucide-react";
import { apiModel } from "@/lib/api";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/States";
import { formatDateTime, safeExternalHref } from "@/lib/utils";
import { filterFacebookPostsByPeriod, summarizeFacebookPosts } from "@/utils/facebook-insights";

const FACEBOOK_POST_LIMIT = 50;

export function ClubFacebookInsightsCard({
  clubId,
  from,
  to,
  canManage = false,
  onOpenSettings,
}: {
  clubId: string;
  from?: string;
  to?: string;
  canManage?: boolean;
  onOpenSettings?: () => void;
}) {
  const queryClient = useQueryClient();
  const [syncError, setSyncError] = useState("");
  const [syncNotice, setSyncNotice] = useState("");
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const fbQuery = useQuery({
    queryKey: qk.clubFacebook(clubId, FACEBOOK_POST_LIMIT),
    queryFn: () => apiModel.clubFacebook(clubId, FACEBOOK_POST_LIMIT),
    enabled: !!clubId,
  });

  const syncMutation = useMutation({
    mutationFn: () => apiModel.syncClubFacebook(clubId),
    onSuccess: (res) => {
      setSyncError("");
      setSyncNotice(`Đã đồng bộ ${res.summary.postsCount} bài viết · ${res.summary.followersCount.toLocaleString("vi-VN")} theo dõi.`);
      queryClient.invalidateQueries({ queryKey: qk.clubFacebook(clubId) });
      queryClient.invalidateQueries({ queryKey: qk.publicClubFacebook(clubId) });
    },
    onError: (e) => {
      setSyncNotice("");
      setSyncError(describeError(e));
      queryClient.invalidateQueries({ queryKey: qk.clubFacebook(clubId) });
    },
  });

  if (fbQuery.isPending) {
    return (
      <section aria-label="Đang tải thống kê Fanpage" className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="h-5 w-56 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-20 animate-pulse rounded-lg bg-muted/60" />
          ))}
        </div>
      </section>
    );
  }

  if (fbQuery.isError || !fbQuery.data) {
    return (
      <section className="rounded-xl border border-destructive/30 bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-destructive">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-bold">Không tải được thống kê Fanpage</h3>
              <p className="mt-1 text-xs">{describeError(fbQuery.error)}</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => fbQuery.refetch()}>Thử lại</Button>
        </div>
      </section>
    );
  }

  const data = fbQuery.data;
  if (!data.connected || !data.page) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Share2 size={16} />
          </span>
          <div>
            <p className="text-sm font-bold text-foreground">Chưa kết nối Fanpage Facebook của CLB</p>
            <p className="text-[11px] text-muted-foreground">
              Kết nối Fanpage để theo dõi người theo dõi, cảm xúc, bình luận và chia sẻ theo kỳ báo cáo.
            </p>
          </div>
        </div>
        {canManage && onOpenSettings && (
          <Button size="sm" variant="outline" onClick={onOpenSettings}>
            <Settings size={13} /> Kết nối trong Cài đặt CLB
          </Button>
        )}
      </section>
    );
  }

  const { page, summary, posts } = data;
  const hasPeriodFilter = Boolean(from || to);
  const periodPosts = hasPeriodFilter ? filterFacebookPostsByPeriod(posts, from, to) : posts;
  const periodSummary = hasPeriodFilter ? summarizeFacebookPosts(periodPosts) : summary;
  const visiblePosts = hasPeriodFilter ? periodPosts : posts;
  const oldestReturnedPost = posts[posts.length - 1];
  const periodMayBeIncomplete =
    hasPeriodFilter &&
    posts.length >= FACEBOOK_POST_LIMIT &&
    summary.postsCount > posts.length &&
    (!from || !oldestReturnedPost || Date.parse(from) <= Date.parse(oldestReturnedPost.publishedAt));
  const pageHref = safeExternalHref(page.pageLink);

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {page.avatarUrl && !brokenImages.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={page.avatarUrl}
              alt={page.pageName}
              onError={() => setBrokenImages((prev) => ({ ...prev, avatar: true }))}
              className="size-9 shrink-0 rounded-lg border border-border object-cover"
            />
          ) : (
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Share2 size={16} />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-xs font-bold uppercase tracking-wider text-foreground">
                Truyền thông Fanpage · {page.pageName}
              </h3>
              {periodSummary.avgEngagementPerPost > 0 && (
                <Badge tone="primary" dot={false}>
                  TB {periodSummary.avgEngagementPerPost} tương tác/bài
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Đồng bộ gần nhất: {page.lastSyncedAt ? formatDateTime(page.lastSyncedAt) : "Chưa có"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {pageHref && (
            <a
              href={pageHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary"
            >
              <ExternalLink size={12} /> Mở Fanpage
            </a>
          )}
          {canManage && (
            <Button size="sm" variant="outline" disabled={syncMutation.isPending} onClick={() => syncMutation.mutate()}>
              <RefreshCw size={13} className={syncMutation.isPending ? "animate-spin" : undefined} />
              {syncMutation.isPending ? "Đang đồng bộ…" : "Đồng bộ"}
            </Button>
          )}
        </div>
      </div>

      {(syncError || page.lastSyncError) && (
        <p role="alert" className="mt-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          {syncError || page.lastSyncError}
        </p>
      )}
      {syncNotice && !syncError && (
        <p className="mt-2.5 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-primary">
          {syncNotice}
        </p>
      )}

      <p className="mt-3 text-[11px] text-muted-foreground">
        {hasPeriodFilter
          ? "Tương tác được tính theo kỳ đang chọn · Người theo dõi là số hiện tại."
          : "Tương tác tích lũy từ các bài đã đồng bộ · Người theo dõi là số hiện tại."}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <FbKpiTile label="Người theo dõi" value={summary.followersCount} sub="Hiện tại" icon={<Users size={14} />} />
        <FbKpiTile label="Lượt cảm xúc" value={periodSummary.totalReactions} icon={<Heart size={14} />} highlight />
        <FbKpiTile label="Bình luận" value={periodSummary.totalComments} icon={<MessageCircle size={14} />} />
        <FbKpiTile label="Chia sẻ" value={periodSummary.totalShares} icon={<Repeat2 size={14} />} />
      </div>

      {periodMayBeIncomplete && (
        <p role="status" className="mt-3 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Kỳ này có thể chưa đủ dữ liệu: API hiện chỉ trả tối đa {FACEBOOK_POST_LIMIT} bài gần nhất. Các tổng tương tác đang tính trên số bài đã tải.
        </p>
      )}

      {summary.postsCount === 0 ? (
        <EmptyState
          icon={<BarChart3 />}
          title="Chưa có dữ liệu Fanpage"
          description="Chưa có bài viết nào được đồng bộ. Hãy đồng bộ Fanpage để bắt đầu xem thống kê."
        />
      ) : visiblePosts.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-border px-4 py-6 text-center">
          <p className="text-sm font-semibold text-foreground">
            {periodMayBeIncomplete ? "Chưa có bài viết phù hợp trong dữ liệu đã tải" : "Không có bài viết trong kỳ này"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Hãy thử chọn kỳ báo cáo khác hoặc đồng bộ lại Fanpage.</p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visiblePosts.map((post) => {
            const postHref = safeExternalHref(post.permalinkUrl);
            const imgSrc = safeExternalHref(post.imageUrl);
            return (
              <article
                key={post.id}
                className="flex flex-col overflow-hidden rounded-xl border border-border/70 bg-background/50 transition-colors hover:border-primary/35"
              >
                {imgSrc && !brokenImages[post.id] && (
                  <div className="aspect-16/9 w-full overflow-hidden border-b border-border/60 bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt=""
                      loading="lazy"
                      onError={() => setBrokenImages((prev) => ({ ...prev, [post.id]: true }))}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                  <div className="space-y-1">
                    <p className="text-[10.5px] font-medium text-muted-foreground">{formatDateTime(post.publishedAt)}</p>
                    <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-foreground">
                      {post.message || "Bài viết hình ảnh / cập nhật trên Fanpage CLB."}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-3 font-mono font-semibold">
                      <span className="inline-flex items-center gap-1 text-primary">
                        <Heart size={12} /> {post.reactionsCount}
                      </span>
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <MessageCircle size={12} /> {post.commentsCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Repeat2 size={12} /> {post.sharesCount}
                      </span>
                    </div>
                    {postHref && (
                      <a
                        href={postHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                      >
                        Xem bài <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {!hasPeriodFilter && summary.postsCount > posts.length && (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Đang hiển thị {posts.length} bài gần nhất trong tổng số {summary.postsCount.toLocaleString("vi-VN")} bài đã đồng bộ.
        </p>
      )}
    </section>
  );
}

function FbKpiTile({
  label,
  value,
  sub,
  icon,
  highlight = false,
}: {
  label: string;
  value: number;
  sub?: string;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/60 px-3 py-2.5">
      <div className="flex items-center justify-between gap-1 text-muted-foreground">
        <span className="truncate text-[11px] font-medium">{label}</span>
        <span className="shrink-0 text-primary">{icon}</span>
      </div>
      <p className={`mt-1 font-mono text-xl font-extrabold tabular-nums ${highlight ? "text-primary" : "text-foreground"}`}>
        {value.toLocaleString("vi-VN")}
      </p>
      {sub && <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">{sub}</p>}
    </div>
  );
}
