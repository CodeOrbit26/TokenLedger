import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import {
  removeProviderConnection,
  saveEncryptedProviderConnection,
} from "@/lib/db/settings-repository";
import { errorToResponse, UnauthorizedError, ValidationError } from "@/lib/errors";
import { PROVIDER_VALUES } from "@/lib/schemas/workload-constants";
import { readBoundedJson } from "@/lib/security/request-size";
import { z } from "zod";

const SaveProviderKeySchema = z.object({
  providerId: z.enum(PROVIDER_VALUES),
  apiKey: z.string().trim().min(12).max(300),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      throw new UnauthorizedError(
        "Sign in with Supabase Auth to store encrypted provider credentials.",
      );
    }

    const body = await readBoundedJson(request, 16 * 1024);
    const parsed = SaveProviderKeySchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid credential payload.",
      );
    }

    const connection = await saveEncryptedProviderConnection({
      userId: user.userId,
      providerId: parsed.data.providerId,
      rawApiKey: parsed.data.apiKey,
    });

    return NextResponse.json({ connection }, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      throw new UnauthorizedError("Authentication required.");
    }

    const providerParam = request.nextUrl.searchParams.get("providerId");
    const parsedProvider = z.enum(PROVIDER_VALUES).safeParse(providerParam);
    if (!parsedProvider.success) {
      throw new ValidationError("Invalid providerId query parameter.");
    }

    await removeProviderConnection(user.userId, parsedProvider.data);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return errorToResponse(error);
  }
}
