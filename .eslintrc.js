module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
    jest: true,
  },
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:prettier/recommended",
    "plugin:@docusaurus/recommended",
  ],
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
  },
  plugins: ["@typescript-eslint"],
  rules: {
    "prettier/prettier": "error",
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    "@typescript-eslint/consistent-type-imports": [
      "warn",
      { prefer: "type-imports" },
    ],
    "@typescript-eslint/ban-ts-comment": [
      "error",
      {
        "ts-expect-error": "allow-with-description",
        "ts-ignore": true,
        "ts-nocheck": true,
        "ts-check": true,
      },
    ],
  },
  overrides: [
    {
      files: [
        "*.config.js",
        "*.config.ts",
        "docusaurus.config.*",
        "sidebars.*",
      ],
      env: { node: true },
      rules: { "@typescript-eslint/no-var-requires": "off" },
    },
    {
      // Sample apps are copied into StackBlitz. They are not Docusaurus pages.
      files: ["examples/**/*.{js,jsx,ts,tsx}"],
      rules: { "@docusaurus/prefer-docusaurus-heading": "off" },
    },
  ],
};
