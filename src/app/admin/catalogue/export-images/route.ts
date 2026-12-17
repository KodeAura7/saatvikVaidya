import { NextResponse, type NextRequest } from "next/server";
import { productImagesZip } from "@/server/admin/product-images-zip";
import { getAdminSession } from "@/server/auth/session";

/**
 * GET /admin/catalogue/export-images?line=top|brand: a ZIP of that line's
 * product photos, each named after its product. Catalogue admins only;
 * anyone else gets a 404. With `variants=1` (Build Your Brand only) the ZIP
 * holds the variant photos, each named "Product_Variant". Each export is written to the admin log.
 */
export async function GET(request: NextRequest) {
  const session = await getAdminSession("catalogue");
  const line = request.nextUrl.searchParams.get("line");
  const variants = request.nextUrl.searchParams.get("variants") === "1";
  if (!session || (variants && line !== "brand") || (line !== "top" && line !== "brand")) return new NextResponse("Not found", { status: 404 });
  try {
    const { stream, fileName } = await productImagesZip(line, session.user.id, variants ? "variants" : "general");
    return new NextResponse(stream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Product photo export failed.", error);
    return new NextResponse("Export failed", { status: 500 });
  }
}
