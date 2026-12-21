// True on the test site (dev.insurbe.com, Vercel project insurbe-dev, branch "dev").
// Set SITE_ENV=test to force it anywhere else (e.g. locally). Never set it on live.
export function isTestSite() {
  return (
    process.env.SITE_ENV === "test" ||
    process.env.VERCEL_GIT_COMMIT_REF === "dev"
  );
}
