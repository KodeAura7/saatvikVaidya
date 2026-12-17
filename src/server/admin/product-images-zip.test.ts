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
      findMany: async (query: { select: { images: { where: { variant: unknown } } } }) => {
        const args = { variantsMode: typeof query.select.images.where.variant === "object" };
        return [
        {
          name: "Triphala Churna",
          variants: [{ key: "v1", name: "Blue", style: "blue" }, { key: "v2", name: "Green", style: "green" }],
          images: [
            { fileKey: "a.jpg", contentType: "image/jpeg", variant: args.variantsMode ? "v1" : null },
            { fileKey: "b.png", contentType: "image/png", variant: args.variantsMode ? "v2" : null },
          ],
        },
      ];
      },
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

  it("writes variant photos named Product_Variant", async () => {
    const { productImagesZip } = await import("./product-images-zip");
    const { stream, count, fileName } = await productImagesZip("brand", "admin-1", "variants");
    expect(count).toBe(2);
    expect(fileName).toMatch(/^variant-photos-build-your-brand-/);
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    const zip = join(dir, "v.zip");
    writeFileSync(zip, new Uint8Array(await new Response(stream).arrayBuffer()));
    const listing = execFileSync("unzip", ["-l", zip]).toString();
    expect(listing).toContain("Triphala Churna_Blue.jpg");
    expect(listing).toContain("Triphala Churna_Green.png");
  });
});
