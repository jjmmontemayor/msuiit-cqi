import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeCompiler } from '@myriaddreamin/typst-ts-node-compiler';

// Compiles Typst markup to PDF in a throwaway folder that also holds the logo.
export async function renderPdf(typ: string): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'typst-'));
  try {
    await copyFile(
      join(process.cwd(), 'assets', 'iitlogo.png'),
      join(dir, 'iitlogo.png'),
    );
    const mainFilePath = join(dir, 'main.typ');
    await writeFile(mainFilePath, typ, 'utf8');
    const compiler = NodeCompiler.create({ workspace: dir });
    return Buffer.from(compiler.pdf({ mainFilePath }));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
