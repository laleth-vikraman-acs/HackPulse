export default {
  devIndicators: false,
  serverExternalPackages: ["twilio"],
  distDir: process.env.TEST_BUILD === "1" ? ".next-test" : ".next",
};
