import type { GeneratedProject } from "./codegen";
import { stackBlitzProjectFiles } from "./projectFiles";

/** Open a generated project in StackBlitz (browser only). */
export async function openInStackBlitz(project: GeneratedProject) {
  const sdk = (await import("@stackblitz/sdk")).default;
  const files = stackBlitzProjectFiles(project);
  const isReact = Boolean(files["index.html"]);

  await sdk.openProject(
    {
      title: project.title,
      description: "Flare FXRP vault integrator sample",
      template: "node",
      files,
    },
    {
      newWindow: true,
      openFile: isReact ? "src/VaultWidget.tsx" : "vault.ts",
      startScript: isReact ? "dev" : "start",
    },
  );
}
