import type { GeneratedProject } from "./codegen";

const REACT_ROOT_FILES = new Set([
  "index.html",
  "package.json",
  ".npmrc",
  "vite.config.ts",
  "tsconfig.json",
]);

/**
 * File tree StackBlitz opens. React samples keep Vite's root files at the
 * project root and put sources under src/. Node samples stay flat.
 */
export function stackBlitzProjectFiles(
  project: GeneratedProject,
): Record<string, string> {
  const isReact = project.files.some((file) => file.path === "index.html");
  const files: Record<string, string> = {};

  for (const file of project.files) {
    const path =
      isReact && !REACT_ROOT_FILES.has(file.path)
        ? `src/${file.path}`
        : file.path;
    files[path] = file.code;
  }

  if (files["src/vault.ts"]) {
    files["src/vault.ts"] = files["src/vault.ts"]
      .replaceAll('from "./shared/abis.ts"', 'from "./shared/abis"')
      .replaceAll('from "./shared/types.ts"', 'from "./shared/types"')
      .replaceAll(
        'from "./shared/encodeInstruction.ts"',
        'from "./shared/encodeInstruction"',
      );
  }

  return files;
}
