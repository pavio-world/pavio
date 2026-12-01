import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  { rules: { "react/no-danger": "error" } },
  {
    ignores: [".next/", "coverage/", "playwright-report/", "test-results/", "supabase/.temp/", "public/sw.js"],
  },
];

export default eslintConfig;
