import nextJest from "next/jest.js";

export default nextJest({ dir: "./" })({
  testEnvironment: "jsdom",
  // Os de e2e/ correm no browser, com o Playwright.
  testPathIgnorePatterns: ["/node_modules/", "/e2e/"],
  setupFilesAfterEnv: ["<rootDir>/src/test/preparar.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
});
