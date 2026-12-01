import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fireTailAttackPreview } from "../../../../../lib/dragon-adult-tail-attack";

export async function GET(_request: Request, { params }: { params: Promise<{ frame: string }> }) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const { frame } = await params;
  if (!/^\d{3}\.png$/.test(frame) || Number(frame.slice(0, 3)) < 1 || Number(frame.slice(0, 3)) > fireTailAttackPreview.frames) {
    return new Response(null, { status: 404 });
  }
  try {
    const png = await readFile(join(process.cwd(), "assets/dragons/source/adult-fire/tail-attack", frame));
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response(null, { status: 404 });
    throw error;
  }
}
