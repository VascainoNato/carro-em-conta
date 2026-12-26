import nextJest from "next/jest.js";

export default nextJest({ dir: "./" })({
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/src/test/preparar.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
});
