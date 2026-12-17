export default {
  devIndicators: false,
  serverExternalPackages: ["twilio", "sharp"],
  distDir:
    process.env.TEST_BUILD === "1"
      ? ".next-test"
      : process.env.PROPERTY_DEMO === "1"
        ? ".next-demo"
        : ".next",
};
