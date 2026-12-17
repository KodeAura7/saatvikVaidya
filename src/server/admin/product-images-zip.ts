import "server-only";
import { photoFileName, variantPhotoFileName } from "@/lib/photo-names";
import { brand as brandCopy } from "@/content/brand";
import { toBrandVariants } from "@/lib/brand-theme";
import { db } from "@/server/db";
import { getStorage } from "@/server/storage";
import { logAdminAction } from "./audit";
import type { ProductLine } from "./catalogue";
import { MAX_EXPORT_ROWS } from "./export";

// A ZIP of every product's general photos, each named after its product
// ("Triphala Churna.jpg", "Triphala Churna (2).jpg"). Written as a stream
// (stored, not compressed: photos are already compressed) so a large catalogue
// never sits in memory. The bulk photo upload reads these names back.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(crc: number, chunk: Uint8Array): number {
  let c = ~crc >>> 0;
  for (let i = 0; i < chunk.length; i++) c = CRC_TABLE[(c ^ chunk[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function dosDateTime(date: Date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

type Entry = { name: Uint8Array; crc: number; size: number; offset: number };

/**
 * `mode` "general" (default): each product's general photos, "Name.jpg".
 * "variants" (Build Your Brand): each variant's photos, "Name_Variant.jpg".
 */
export async function productImagesZip(
  line: ProductLine,
  actorId: string,
  mode: "general" | "variants" = "general",
) {
  const variantsMode = mode === "variants";
  const products = await db.product.findMany({
    where: { brandEligible: line === "brand" },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    take: MAX_EXPORT_ROWS,
    select: {
      name: true,
      variants: { orderBy: { sortOrder: "asc" }, select: { key: true, name: true, style: true } },
      images: {
        where: variantsMode ? { variant: { not: null } } : { variant: null },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: { fileKey: true, contentType: true, variant: true },
      },
    },
  });
  // Same product name twice: number the files so none overwrites another.
  const used = new Map<string, number>();
  const files: { name: string; fileKey: string }[] = [];
  for (const product of products) {
    const names = new Map(
      toBrandVariants(product.variants ?? [], brandCopy.customise.themes).map((v) => [v.key, v.name]),
    );
    const perVariant = new Map<string, number>();
    product.images.forEach((image, index) => {
      const ext = EXTENSIONS[image.contentType] ?? "jpg";
      let name: string;
      if (variantsMode) {
        const key = image.variant ?? "";
        const nth = perVariant.get(key) ?? 0;
        perVariant.set(key, nth + 1);
        name = variantPhotoFileName(product.name, names.get(key) ?? key, nth, ext);
      } else {
        name = photoFileName(product.name, index, ext);
      }
      const seen = used.get(name.toLowerCase()) ?? 0;
      used.set(name.toLowerCase(), seen + 1);
      if (seen > 0) name = name.replace(/(\.\w+)$/, ` (copy ${seen + 1})$1`);
      files.push({ name, fileKey: image.fileKey });
    });
  }
  await db.$transaction((tx) =>
    logAdminAction(tx, {
      actorId,
      action: variantsMode ? "export.variant-images" : "export.product-images",
      resource: "Product",
      resourceId: line,
      changes: { rows: { from: null, to: files.length } },
    }),
  );

  const storage = getStorage();
  const encoder = new TextEncoder();
  const { time, day } = dosDateTime(new Date());
  const entries: Entry[] = [];
  let offset = 0;
  let next = 0;

  const header = (size: number, write: (v: DataView) => void) => {
    const buffer = new Uint8Array(size);
    write(new DataView(buffer.buffer));
    return buffer;
  };

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const send = (chunk: Uint8Array) => {
        controller.enqueue(chunk);
        offset += chunk.length;
      };
      if (next < files.length) {
        const file = files[next++];
        const name = encoder.encode(file.name);
        const start = offset;
        const stored = await storage.get(file.fileKey);
        if (!stored) {
          console.error(`[product-images-zip] file missing from storage: ${file.fileKey}`);
          return;
        }
        // Local header: sizes and CRC come after the data (flag bit 3).
        const local = header(30 + name.length, (v) => {
          v.setUint32(0, 0x04034b50, true);
          v.setUint16(4, 20, true);
          v.setUint16(6, 0x0808, true);
          v.setUint16(10, time, true);
          v.setUint16(12, day, true);
          v.setUint16(26, name.length, true);
        });
        local.set(name, 30);
        send(local);
        let crc = 0;
        let size = 0;
        const reader = stored.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          crc = crc32(crc, value);
          size += value.length;
          send(value);
        }
        send(
          header(16, (v) => {
            v.setUint32(0, 0x08074b50, true);
            v.setUint32(4, crc, true);
            v.setUint32(8, size, true);
            v.setUint32(12, size, true);
          }),
        );
        entries.push({ name, crc, size, offset: start });
        return;
      }
      // Central directory, then the end record.
      const centralStart = offset;
      for (const entry of entries) {
        const central = header(46 + entry.name.length, (v) => {
          v.setUint32(0, 0x02014b50, true);
          v.setUint16(4, 20, true);
          v.setUint16(6, 20, true);
          v.setUint16(8, 0x0808, true);
          v.setUint16(12, time, true);
          v.setUint16(14, day, true);
          v.setUint32(16, entry.crc, true);
          v.setUint32(20, entry.size, true);
          v.setUint32(24, entry.size, true);
          v.setUint16(28, entry.name.length, true);
          v.setUint32(42, entry.offset, true);
        });
        central.set(entry.name, 46);
        send(central);
      }
      const centralSize = offset - centralStart;
      send(
        header(22, (v) => {
          v.setUint32(0, 0x06054b50, true);
          v.setUint16(8, entries.length, true);
          v.setUint16(10, entries.length, true);
          v.setUint32(12, centralSize, true);
          v.setUint32(16, centralStart, true);
        }),
      );
      controller.close();
    },
  });
  const date = new Date().toISOString().slice(0, 10);
  return {
    stream,
    count: files.length,
    fileName: `${variantsMode ? "variant-photos" : "product-photos"}-${line === "brand" ? "build-your-brand" : "top-brands"}-${date}.zip`,
  };
}
