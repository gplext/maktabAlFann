/**
 * A smaller copy of a picture uploaded to the site, for cards and lists: the server makes it (WebP)
 * the first time it is asked for and keeps it. Other pictures are returned as they are.
 */
const UPLOADED = /^\/api\/storage\/objects\/uploads\/[0-9a-f-]{36}$/;
export const sized = (url: string | null | undefined, width: 480 | 960 | 1600): string =>
  !url ? "" : UPLOADED.test(url) ? `${url}?w=${width}` : url;
