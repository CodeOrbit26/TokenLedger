import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { getUserSettingsData } from "@/lib/db/settings-repository";
import { errorToResponse, UnauthorizedError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      throw new UnauthorizedError("Authentication required for workspace export.");
    }

    const data = await getUserSettingsData(user.userId);
    return new NextResponse(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          user: { userId: user.userId, email: user.email },
          profile: data.profile,
          connectedProviders: data.connections,
          reports: data.recentReports,
        },
        null,
        2,
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="tokenledger-account-export.json"`,
        },
      },
    );
  } catch (error) {
    return errorToResponse(error);
  }
}
