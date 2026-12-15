import assert from "node:assert/strict";
import test from "node:test";
import type { ClubFacebookPostItem } from "@/types/club/facebook.types";
import { filterFacebookPostsByPeriod, summarizeFacebookPosts } from "@/utils/facebook-insights";

const posts: ClubFacebookPostItem[] = [
  {
    id: "post-1",
    fbPostId: "fb-1",
    publishedAt: "2026-04-01T10:00:00Z",
    reactionsCount: 12,
    commentsCount: 3,
    sharesCount: 2,
    syncedAt: "2026-04-02T10:00:00Z",
  },
  {
    id: "post-2",
    fbPostId: "fb-2",
    publishedAt: "2026-04-15T10:00:00Z",
    reactionsCount: 8,
    commentsCount: 4,
    sharesCount: 1,
    syncedAt: "2026-04-16T10:00:00Z",
  },
];

test("filterFacebookPostsByPeriod includes posts on either boundary and supports open-ended ranges", () => {
  assert.deepEqual(
    filterFacebookPostsByPeriod(posts, "2026-04-01T10:00:00Z", "2026-04-15T10:00:00Z").map((post) => post.id),
    ["post-1", "post-2"],
  );
  assert.deepEqual(
    filterFacebookPostsByPeriod(posts, undefined, "2026-04-01T10:00:00Z").map((post) => post.id),
    ["post-1"],
  );
});

test("summarizeFacebookPosts totals period engagement and returns zero averages for no posts", () => {
  assert.deepEqual(summarizeFacebookPosts(posts), {
    totalReactions: 20,
    totalComments: 7,
    totalShares: 3,
    avgEngagementPerPost: 15,
  });
  assert.deepEqual(summarizeFacebookPosts([]), {
    totalReactions: 0,
    totalComments: 0,
    totalShares: 0,
    avgEngagementPerPost: 0,
  });
});
