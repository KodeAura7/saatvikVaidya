import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const files: Record<string, Uint8Array> = {
  "a.jpg": new TextEncoder().encode("first image bytes"),
  "b.png": new TextEncoder().encode("second"),
};
vi.mock("@/server/storage", () => ({
  getStorage: () => ({
    get: async (key: string) => {
      const data = files[key];
      return data
        ? { size: data.length, body: new Blob([data as BlobPart]).stream() as ReadableStream<Uint8Array> }
        : null;
    },
  }),
}));
vi.mock("./audit", () => ({ logAdminAction: vi.fn() }));
vi.mock("@/server/db", () => ({
  db: {
    product: {
      findMany: async () => [
        { name: "Triphala Churna", images: [{ fileKey: "a.jpg", contentType: "image/jpeg" }, { fileKey: "b.png", contentType: "image/png" }] },
      ],
    },
    $transaction: async (fn: (tx: unknown) => unknown) => fn({}),
  },
}));

describe("productImagesZip", () => {
  it("writes a valid ZIP with files named after the product", async () => {
    const { productImagesZip } = await import("./product-images-zip");
    const { stream, count } = await productImagesZip("top", "admin-1");
    expect(count).toBe(2);
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    const zip = join(dir, "t.zip");
    writeFileSync(zip, bytes);
    const listing = execFileSync("unzip", ["-l", zip]).toString();
    expect(listing).toContain("Triphala Churna.jpg");
    expect(listing).toContain("Triphala Churna (2).png");
    execFileSync("unzip", ["-tq", zip]);
    execFileSync("unzip", ["-o", "-q", zip, "-d", dir]);
    expect(readFileSync(join(dir, "Triphala Churna.jpg"), "utf8")).toBe("first image bytes");
  });
});
