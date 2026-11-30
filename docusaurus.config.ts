import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

// Use the GitLab-specific flag (not generic CI) so we only skip build-time
// work in the memory-constrained lint:build job, never in the actual
// production deploy, which may run on a different CI provider that also
// sets CI=true.
const isGitlabCI = process.env.GITLAB_CI === "true";

const config: Config = {
  title: "Flare Developer Hub",
  tagline: "Official documentation for Flare.",
  favicon: "/img/favicon.ico",

  url: "https://dev.flare.network",
  baseUrl: "/",

  organizationName: "flare-foundation",
  projectName: "developer-hub",

  onBrokenAnchors: "throw",
  onDuplicateRoutes: "throw",
  onBrokenLinks: "throw",

  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownImages: "throw",
      onBrokenMarkdownLinks: "throw",
    },
  },

  trailingSlash: false,

  i18n: {
    defaultLocale: "en",
    locales: ["en"],
    localeConfigs: {
      en: { htmlLang: "en" },
    },
  },

  headTags: [
    {
      tagName: "meta",
      attributes: {
        name: "google-site-verification",
        content: "S7ko-mhGTnZdYIIAcKUa-IsjtF8x-0wvleX2uDUg0NU",
      },
    },
    {
      tagName: "meta",
      attributes: {
        property: "og:type",
        content: "website",
      },
    },
    {
      tagName: "link",
      attributes: {
        rel: "preload",
        href: "/fonts/Satoshi/Satoshi-Variable.woff2",
        as: "font",
        type: "font/woff2",
        crossorigin: "anonymous",
      },
    },
    {
      tagName: "script",
      attributes: {
        type: "application/ld+json",
      },
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": "https://flare.network/#organization",
            name: "Flare Ecosystems Limited",
            alternateName: ["Flare", "Flare Network", "Flare Foundation"],
            url: "https://flare.network/",
            logo: "https://dev.flare.network/img/ui/flare-icon.light.svg",
            email: "info@flare.network",
            sameAs: [
              "https://github.com/flare-foundation",
              "https://x.com/FlareNetworks",
              "https://t.me/FlareNetwork",
            ],
            contactPoint: [
              {
                "@type": "ContactPoint",
                contactType: "customer support",
                email: "info@flare.network",
                url: "https://flare.network/resources/technical-support",
              },
            ],
            address: {
              "@type": "PostalAddress",
              streetAddress: "Commerce House, Wickhams Cay 1, P.O. Box 3140",
              addressLocality: "Road Town",
              addressRegion: "Tortola",
              postalCode: "VG 1110",
              addressCountry: "VG",
            },
          },
          {
            "@type": "WebSite",
            "@id": "https://dev.flare.network/#website",
            name: "Flare Developer Hub",
            url: "https://dev.flare.network/",
            description:
              "Official documentation for Flare: tutorials, SDKs, API docs, and AI agent tools.",
            publisher: { "@id": "https://flare.network/#organization" },
          },
          {
            "@type": "SoftwareApplication",
            "@id": "https://dev.flare.network/#software",
            name: "Flare Developer Hub",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web",
            url: "https://dev.flare.network/",
            description:
              "Developer documentation, MCP tools, and Data Availability OpenAPI for building on Flare.",
            provider: { "@id": "https://flare.network/#organization" },
          },
        ],
      }),
    },
  ],

  // Experimental features in preparation for Docusaurus v4 upgrade
  // rspack is disabled currently due to bundling performance issues
  future: {
    v4: true,
    experimental_faster: {
      swcJsLoader: true,
      swcJsMinimizer: true,
      swcHtmlMinimizer: true,
      lightningCssMinimizer: true,
      rspackBundler: false,
      rspackPersistentCache: false,
      // Worker threads / cross-compiler cache raise peak RSS; keep them off in CI.
      ssgWorkerThreads: process.env.CI !== "true",
      mdxCrossCompilerCache: process.env.CI !== "true",
    },
  },

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          routeBasePath: "/",
          remarkPlugins: [remarkMath],
          rehypePlugins: [rehypeKatex],
          editUrl:
            "https://github.com/flare-foundation/developer-hub/edit/main",
          onInlineTags: "throw",
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
        gtag: {
          trackingID: "G-E6JBVK9HQX",
          anonymizeIP: true,
        },
        googleTagManager: {
          containerId: "GTM-WX2D2TR",
        },
        sitemap: {
          lastmod: "date",
          ignorePatterns: ["/tags/**", "/**/*.pdf"],
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: "img/flare-developer-hub.png",
    colorMode: {
      defaultMode: "light",
      respectPrefersColorScheme: true,
    },
    docs: {
      sidebar: {
        autoCollapseCategories: false,
      },
    },
    navbar: {
      title: "Developer Hub",
      hideOnScroll: false,
      logo: {
        alt: "Flare Icon",
        src: "img/ui/flare-icon.light.svg",
        srcDark: "img/ui/flare-icon.dark.svg",
        width: 32,
        height: 32,
      },
      items: [
        {
          to: "/developers",
          label: "Developers",
          position: "left",
        },
        {
          href: "https://github.com/flare-foundation/developer-hub",
          className: "header-github-link",
          "aria-label": "GitHub repository",
          position: "right",
        },
      ],
    },
    footer: {
      style: "light",
      logo: {
        alt: "Flare Logo",
        src: "img/ui/footer-logo.light.svg",
        srcDark: "img/ui/footer-logo.dark.svg",
        href: "https://flare.network/",
        width: 405,
        height: 35.25,
        target: "_blank",
      },
      links: [
        {
          title: "Flare",
          items: [
            {
              label: "Support",
              href: "https://flare.network/resources/technical-support",
            },
            {
              label: "Brand Kit",
              href: "https://flare.network/media",
            },
            {
              label: "Terms & Conditions",
              href: "https://flare.network/privacy-policy/",
            },
            {
              label: "UK Disclaimer",
              href: "https://flare.network/uk-disclaimer",
            },
          ],
        },
        {
          title: "Resources",
          items: [
            {
              label: "Whitepapers",
              to: "/support/whitepapers",
            },
            {
              label: "Audits",
              to: "/support/audits",
            },
            {
              label: "FAQs",
              to: "/support/faqs",
            },
            {
              label: "FLR",
              to: "/support/flr",
            },
          ],
        },
        {
          title: "Explore",
          items: [
            {
              label: "Flare Explorer",
              href: "https://flare-explorer.flare.network",
            },
            {
              label: "Systems Explorer",
              href: "https://flare-systems-explorer.flare.network",
            },
            {
              label: "Bug Bounty",
              href: "https://immunefi.com/bug-bounty/flarenetwork/information/",
            },
            {
              label: "Grants",
              href: "https://flare.network/grants",
            },
          ],
        },
        {
          title: "Governance",
          items: [
            {
              label: "Flare Portal",
              href: "https://portal.flare.network/",
            },
            {
              label: "Governance Proposals",
              href: "https://proposals.flare.network",
            },
          ],
        },
      ],
      copyright: `© Flare ${new Date().getFullYear()}`,
    },
    prism: {
      additionalLanguages: ["solidity", "bash", "json", "toml", "diff"],
      theme: prismThemes.oneDark,
      darkTheme: prismThemes.oneDark,
    },
    mermaid: {
      theme: { light: "neutral", dark: "dark" },
    },
  } satisfies Preset.ThemeConfig,
  themes: [
    "@docusaurus/theme-mermaid",
    // Building the local search index is memory-heavy and unnecessary for
    // lint:build, which only verifies the site compiles.
    ...(isGitlabCI
      ? []
      : [
          [
            require.resolve("@easyops-cn/docusaurus-search-local"),
            {
              language: ["en"],
              indexDocs: true,
              indexPages: true,
              indexBlog: false,
              hashed: true,
              docsRouteBasePath: "/",
            },
          ],
        ]),
  ],
  stylesheets: [
    {
      href: "https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.css",
      type: "text/css",
      integrity:
        "sha384-5TcZemv2l/9On385z///+d7MSYlvIEw9FuZTIdZ14vJLqWphw7e7ZPuOiCHJcFCP",
      crossorigin: "anonymous",
    },
  ],
  plugins: [
    require.resolve("./webpack.config.js"),
    "docusaurus-plugin-mermaid-pan-zoom",
    [
      "@docusaurus/plugin-client-redirects",
      {
        redirects: [
          {
            from: "/fdc/guides/fdc-by-hand-evm-transaction",
            to: "/fdc/guides/fdc-by-hand/evm-transaction",
          },
          {
            from: "/fassets/direct-minting",
            to: "/fassets/minting",
          },
          {
            from: "/fassets/troubleshooting/direct-minting-troubleshooting",
            to: "/fassets/troubleshooting/minting-troubleshooting",
          },
          {
            from: "/fassets/developer-guides/fassets-direct-minting",
            to: "/fassets/developer-guides/fassets-mint",
          },
          {
            from: "/fassets/developer-guides/fassets-direct-minting-tag",
            to: "/fassets/developer-guides/fassets-mint?fxrp-mint=tag#minting-tag",
          },
          {
            from: "/fassets/developer-guides/fassets-direct-minting-limits",
            to: "/fassets/developer-guides/fassets-mint-limits",
          },
          {
            from: "/fassets/developer-guides/fassets-direct-minting-tag-transfer",
            to: "/fassets/developer-guides/fassets-mint?fxrp-mint=tag#transfer-a-minting-tag",
          },
          {
            from: "/fassets/developer-guides/fassets-mint-tag",
            to: "/fassets/developer-guides/fassets-mint?fxrp-mint=tag#minting-tag",
          },
          {
            from: "/fassets/developer-guides/fassets-mint-tag-transfer",
            to: "/fassets/developer-guides/fassets-mint?fxrp-mint=tag#transfer-a-minting-tag",
          },
          {
            from: "/fassets/developer-guides/fassets-redeem-with-tag",
            to: "/fassets/developer-guides/fassets-redeem-amount#xrpl-destination-tag",
          },
          {
            from: "/fassets/developer-guides/fassets-redeem",
            to: "/fassets/developer-guides/fassets-redeem-amount",
          },
          {
            from: "/fassets/developer-guides/fassets-settings-solidity",
            to: "/fassets/developer-guides/fassets-settings#solidity",
          },
          {
            from: "/fassets/developer-guides/fassets-settings-node",
            to: "/fassets/developer-guides/fassets-settings#typescript",
          },
          {
            from: "/fassets/developer-guides/fassets-list-agents",
            to: "/fassets/developer-guides/fassets-agents#list-agents",
          },
          {
            from: "/fassets/developer-guides/fassets-agent-details",
            to: "/fassets/developer-guides/fassets-agents#read-agent-details",
          },
          {
            from: "/fcc/guides/sign-extension",
            to: "/fcc/guides/wallets-extension",
          },
          {
            from: "/fcc/guides/weather-insurance-extension",
            to: "/fcc/guides/external-api-extension",
          },
          {
            from: "/fcc/guides/protocol-redeploy-migration",
            to: "/fcc/troubleshooting",
          },
          {
            from: "/network/guides/flare-developer-hub-mcp-server",
            to: "/network/guides/flare-mcp-server",
          },
        ],
      },
    ],
    [
      "docusaurus-plugin-copy-page-button",
      {
        mcpServer: {
          name: "Flare MCP Server",
          url: "https://mcp.flare.network",
        },
      },
    ],
    [
      "docusaurus-plugin-llms",
      {
        title: "Flare Developer Hub",
        description: "Official documentation for Flare.",
        // scope
        docsDir: "docs",
        // URLs: we use routeBasePath "/" so docs are at root, not /docs
        pathTransformation: {
          ignorePaths: ["docs"],
        },
        // outputs
        generateLLMsTxt: true,
        generateLLMsFullTxt: true,
        llmsTxtFilename: "llms.txt",
        llmsFullTxtFilename: "llms-full.txt",
        // curation
        includeOrder: [
          "1-intro.mdx",
          "developers.mdx",
          "about.mdx",
          "contact.mdx",
          "privacy.mdx",
          "**/network/**/*.mdx",
          "**/network/**/*.md",
          "**/ftso/**/*.mdx",
          "**/ftso/**/*.md",
          "**/fdc/**/*.mdx",
          "**/fdc/**/*.md",
          "**/fassets/**/*.mdx",
          "**/fassets/**/*.md",
          "**/fxrp/**/*.mdx",
          "**/fxrp/**/*.md",
          "**/smart-accounts/**/*.mdx",
          "**/smart-accounts/**/*.md",
          "**/fcc/**/*.mdx",
          "**/fcc/**/*.md",
          "**/run-node/**/*.mdx",
          "**/run-node/**/*.md",
          "**/support/**/*.mdx",
          "**/support/**/*.md",
        ],
        ignoreFiles: [
          "**/node_modules/**",
          "**/.git/**",
          "**/.docusaurus/**",
          "**/build/**",
          "**/*.txt",
        ],
        includeUnmatchedLast: false,
        // cleaning
        excludeImports: true,
        removeDuplicateHeadings: true,
        // consolidate bundles for better retrieval
        // no file larger than 250k tokens
        customLLMFiles: [
          {
            filename: "llms-network.txt",
            includePatterns: ["**/network/**/*.mdx", "**/network/**/*.md"],
            fullContent: true,
            title: "Network Documentation",
            description:
              "Flare Network concepts, integration guides, SDKs, and API/Solidity references",
          },
          {
            filename: "llms-ftso.txt",
            includePatterns: ["**/ftso/**/*.mdx", "**/ftso/**/*.md"],
            fullContent: true,
            title: "FTSO Documentation",
            description:
              "Flare Time Series Oracle (FTSO) concepts, integration guides, and API/Solidity references",
          },
          {
            filename: "llms-fdc.txt",
            includePatterns: ["**/fdc/**/*.mdx", "**/fdc/**/*.md"],
            fullContent: true,
            title: "FDC Documentation",
            description:
              "Flare Data Connector (FDC) concepts, integration guides, and API/Solidity references",
          },
          {
            filename: "llms-fassets.txt",
            includePatterns: ["**/fassets/**/*.mdx", "**/fassets/**/*.md"],
            fullContent: true,
            title: "FAssets Documentation",
            description:
              "FAssets concepts, integration guides, and API/Solidity references",
          },
          {
            filename: "llms-fxrp.txt",
            includePatterns: ["**/fxrp/**/*.mdx", "**/fxrp/**/*.md"],
            fullContent: true,
            title: "FXRP Documentation",
            description:
              "FXRP utility on Flare, including Firelight/Upshift vaults, OFT auto-mint/redeem, and token interactions",
          },
          {
            filename: "llms-smart-accounts.txt",
            includePatterns: [
              "**/smart-accounts/**/*.mdx",
              "**/smart-accounts/**/*.md",
            ],
            fullContent: true,
            title: "Flare Smart Accounts Documentation",
            description:
              "Account abstraction for XRPL users interacting with Flare, including the MasterAccountController, custom instructions, and CLI guides",
          },
          {
            filename: "llms-fcc.txt",
            includePatterns: ["**/fcc/**/*.mdx", "**/fcc/**/*.md"],
            fullContent: true,
            title: "Flare Confidential Compute Documentation",
            description:
              "Flare Confidential Compute (FCC) concepts and integration guides using Trusted Execution Environments",
          },
          {
            filename: "llms-node-operators.txt",
            includePatterns: ["**/run-node/**/*.mdx", "**/run-node/**/*.md"],
            fullContent: true,
            title: "Flare Node Documentation",
            description: "Runbooks and guides for Flare node operators",
          },
          {
            filename: "llms-reference.txt",
            includePatterns: [
              "**/solidity-reference/**/*.mdx",
              "**/solidity-reference/**/*.md",
              "**/reference/**/*.mdx",
              "**/reference/**/*.md",
            ],
            fullContent: true,
            title: "API and Solidity Reference (All Modules)",
            description:
              "Consolidated interfaces and API references across Network, FTSO, FDC and FAssets.",
          },
        ],
      },
    ],
    [
      "docusaurus-plugin-mcp-server",
      {
        server: {
          name: "Flare DevHub MCP Server",
          version: "1.0.0",
        },
      },
    ],
  ],
  scripts: [
    // Defer cookie script loading until after page load
    {
      src: "/js/cookie-loader.js",
      defer: true,
    },
  ],
};

export default config;
