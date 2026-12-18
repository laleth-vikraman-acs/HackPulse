export default {
  devIndicators: false,
  serverExternalPackages: ["twilio", "sharp", "playwright", "playwright-core"],
  distDir:process.env.VIDEO_DEMO==="1"&&process.env.NODE_ENV==="development"?".next-video":
    process.env.TEST_BUILD === "1"
      ? process.env.RISK_TEST === "1"
        ? ".next-risk"
        : ".next-test"
      : process.env.PROPERTY_DEMO === "1"
        ? ".next-demo"
        : ".next",
};
