import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  deleteUserAccountAndData,
  getUserSettingsData,
  upsertUserProfileSettings,
  UserProfileSettingsSchema,
} from "@/lib/db/settings-repository";
import { errorToResponse, UnauthorizedError, ValidationError } from "@/lib/errors";
import { readBoundedJson } from "@/lib/security/request-size";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      throw new UnauthorizedError(
        "Sign in with Supabase Auth to access account settings.",
      );
    }

    const data = await getUserSettingsData(user.userId);
    return NextResponse.json({
      user: { userId: user.userId, email: user.email },
      ...data,
    });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      throw new UnauthorizedError(
        "Sign in with Supabase Auth to update settings.",
      );
    }

    const body = await readBoundedJson(request, 16 * 1024);
    const parsed = UserProfileSettingsSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid settings payload.",
      );
    }

    const profile = await upsertUserProfileSettings(user.userId, parsed.data);
    return NextResponse.json({ profile });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      throw new UnauthorizedError(
        "Sign in with Supabase Auth before deleting account data.",
      );
    }

    await deleteUserAccountAndData(user.userId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return errorToResponse(error);
  }
}
