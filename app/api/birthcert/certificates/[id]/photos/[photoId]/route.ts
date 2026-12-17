import type { NextRequest } from "next/server";
import { prisma } from "@/web/lib/prisma";
import { audit, operatorName } from "@/web/lib/birthcert/access";
import { json, operatorToken, routeError } from "@/web/lib/birthcert/http";

// DELETE: remove a sealed photo on the homeowner's request. The bytes go; the row and its hash in
// every manifest stay, so the seal check shows it as "deleted" and the rest still verifies.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const t = operatorToken(req);
  if (typeof t !== "string") return t;
  const { id, photoId } = await params;
  const by = operatorName(req);
  try {
    const r = await prisma.birthCertFile.updateMany({
      where: { id: photoId, certId: id, kind: "photo", deletedAt: null },
      data: { deletedAt: new Date(), deletedBy: by, data: null },
    });
    if (!r.count) return json({ error: "No such photo." }, 404);
    await audit(id, "user", by, "photo.deleted", `${photoId} (homeowner's request)`);
    return json({ ok: true });
  } catch (e) { return routeError(e, "photo delete"); }
}
