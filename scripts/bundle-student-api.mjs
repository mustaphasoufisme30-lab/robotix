import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const ROUTES = [
  {
    outFile: 'api/auth/eleve/login.ts',
    exportName: 'handleEleveLogin',
  },
  {
    outFile: 'api/auth/eleve/set-code-secret.ts',
    exportName: 'handleEleveSetCodeSecret',
  },
  {
    outFile: 'api/eleve/mes-notes.ts',
    exportName: 'handleEleveMesNotes',
  },
  {
    outFile: 'api/prof/notes.ts',
    exportName: 'handleProfNotes',
  },
  {
    outFile: 'api/prof/eleve/reset-code.ts',
    exportName: 'handleProfResetCode',
  },
  {
    outFile: 'api/admin/robotix/reset-code.ts',
    exportName: 'handleAdminRobotixResetCode',
  },
];

const BANNER = `// Auto-generated self-contained Vercel serverless handler from src/utils/studentApiHandlers.ts
// Do not edit directly — run: node scripts/bundle-student-api.mjs
// @ts-nocheck
`;

const entryPath = path.resolve(process.cwd(), 'src/utils/studentApiHandlers.ts');

for (const route of ROUTES) {
  const virtualEntry = `
import { ${route.exportName} } from ${JSON.stringify(entryPath)};
export { ${route.exportName} };
export default async function handler(req, res) {
  try {
    return await ${route.exportName}(req, res);
  } catch (err) {
    if (!res.writableEnded) {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify({
        ok: false,
        errorCode: 'SERVER_INTERNAL_ERROR',
        error: 'Erreur interne du service authentification/notes.',
      }));
    }
  }
}
`;

  const result = await esbuild.build({
    stdin: {
      contents: virtualEntry,
      resolveDir: process.cwd(),
      loader: 'ts',
      sourcefile: `${route.outFile}.entry.ts`,
    },
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    write: false,
    external: ['bcryptjs', 'node:*'],
    banner: { js: BANNER },
    logLevel: 'silent',
    treeShaking: true,
  });

  const code = result.outputFiles[0].text;
  const targetPath = path.resolve(process.cwd(), route.outFile);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, code, 'utf8');
  console.log(`Bundled ${route.outFile} (${code.length} bytes)`);
}
