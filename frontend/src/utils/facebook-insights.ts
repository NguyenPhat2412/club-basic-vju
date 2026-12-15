import type { ClubFacebookPostItem } from "@/types/club/facebook.types";

export function filterFacebookPostsByPeriod(
  posts: ClubFacebookPostItem[],
  from?: string,
  to?: string,
): ClubFacebookPostItem[] {
  const fromTime = from ? Date.parse(from) : Number.NEGATIVE_INFINITY;
  const toTime = to ? Date.parse(to) : Number.POSITIVE_INFINITY;

  return posts.filter((post) => {
    const publishedTime = Date.parse(post.publishedAt);
    return publishedTime >= fromTime && publishedTime <= toTime;
  });
}

export function summarizeFacebookPosts(posts: ClubFacebookPostItem[]) {
  const totalReactions = posts.reduce((total, post) => total + post.reactionsCount, 0);
  const totalComments = posts.reduce((total, post) => total + post.commentsCount, 0);
  const totalShares = posts.reduce((total, post) => total + post.sharesCount, 0);
  const avgEngagementPerPost = posts.length
    ? Math.round(((totalReactions + totalComments + totalShares) / posts.length) * 10) / 10
    : 0;

  return { totalReactions, totalComments, totalShares, avgEngagementPerPost };
}
