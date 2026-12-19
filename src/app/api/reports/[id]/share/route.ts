import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getReportWithShareMetaByPublicId, updateReportShareState } from "@/lib/db/report-repository";
import { errorToResponse, ValidationError } from "@/lib/errors";
import { readBoundedJson } from "@/lib/security/request-size";
import { z } from "zod";

const SharePatchSchema = z.object({
  isPublic: z.boolean(),
  expiresInHours: z.coerce.number().int().min(1).max(24 * 365).nullable().optional(),
  revokeNow: z.boolean().optional(),
  ownerEditToken: z.string().trim().max(128).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { shareMeta } = await getReportWithShareMetaByPublicId(id);
    return NextResponse.json({
      share: {
        isPublic: shareMeta.isPublic,
        sharedAt: shareMeta.sharedAt,
        expiresAt: shareMeta.expiresAt,
        revokedAt: shareMeta.revokedAt,
      },
    });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await readBoundedJson(request, 16 * 1024);
    const parsed = SharePatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid share configuration.",
      );
    }

    const user = await getAuthenticatedUser(request);
    const headerToken = request.headers.get("x-share-edit-token")?.trim();

    const updated = await updateReportShareState({
      publicId: id,
      isPublic: parsed.data.isPublic,
      expiresInHours: parsed.data.expiresInHours,
      revokeNow: parsed.data.revokeNow,
      actorUserId: user?.userId ?? null,
      ownerEditToken: parsed.data.ownerEditToken ?? headerToken ?? null,
    });

    return NextResponse.json({
      share: {
        isPublic: updated.isPublic,
        sharedAt: updated.sharedAt,
        expiresAt: updated.expiresAt,
        revokedAt: updated.revokedAt,
      },
    });
  } catch (error) {
    return errorToResponse(error);
  }
}
