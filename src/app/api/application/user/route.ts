import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { prisma } from "@/lib/prisma";
import { tkCertificateRef } from "@/lib/tk/certificate";
import { tkCustomerUploadAllowed, tkNeedsPhoto, tkUploadRecords } from "@/lib/tk/documents";
import { TK_ACTION_TEXT, type TkStatus } from "@/lib/tk/status";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    console.log("📧 Session:", session?.user?.email);

    if (!session?.user?.email) {
      console.log("❌ No email in session");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    /**
     * USER
     */
    const user = await prisma.user.findUnique({
      where: {
        email: session.user.email,
      },
    });

    console.log("👤 User ID:", user?.id);

    /**
     * HALLESCHE APPLICATIONS
     */
    const applications =
      await prisma.application.findMany({
        where: {
          OR: [
            { userId: session.user.email },
            user ? { userId: user.id } : { userId: null },
          ],
        },

        orderBy: {
          createdAt: "desc",
        },
      });
    // HanseMerkur bookings and TK / DAK applications are listed below from
    // their own records; their Application rows only carry the commission.
    const ownApplications = applications.filter(
      (app) => !app.orderId.startsWith("HMR-") && app.product !== "Public Health Insurance",
    );

    console.log("📋 Applications found:", ownApplications.length);

    /**
     * DAK APPLICATIONS
     */
const insuranceApplications =
  await prisma.insuranceApplication.findMany({
    where: {
      provider: {
        in: ["DAK", "TK"],
      },
    },

    orderBy: {
      createdAt: "desc",
    },
  });

const filteredInsuranceApplications =
  insuranceApplications.filter(
    (app: any) =>
      (app.payload as any)?.personal
        ?.email === session?.user?.email,
  );

console.log(
  "🏥 Insurance applications found:",
  filteredInsuranceApplications.length,
);

/**
 * FORMAT INSURANCE APPS
 */
const formattedInsuranceApps =
  filteredInsuranceApplications.map(
    (app) => ({
      id: app.id,

      orderId: app.id,

      provider: app.provider,

      status:
        app.status?.toLowerCase() ||
        "submitted",

      createdAt: app.createdAt,

      isDak:
        app.provider === "DAK",

      // TK provisional certificate saved for this application.
      certificateAvailable:
        app.provider === "TK" && !!tkCertificateRef(app.payload),

      // Latest status from TK (membership + what TK needs from the customer).
      tkStatus:
        app.provider === "TK" ? tkCustomerStatus((app.payload as { tkStatus?: TkStatus } | null)?.tkStatus) : null,

      // Customer can send TK the photo / documents TK asked for.
      tkUpload:
        app.provider === "TK" && tkCustomerUploadAllowed(app)
          ? {
              needsPhoto: tkNeedsPhoto(app.payload),
              lastSentAt: tkUploadRecords(app.payload).filter((item) => item.ok).at(-1)?.at ?? null,
            }
          : null,
    }),
  );

    /**
     * HANSEMERKUR BOOKINGS (paid and confirmed only)
     */
    const email = session.user.email.toLowerCase();
    const hmrBookings = (
      await prisma.insuranceApplication.findMany({
        where: { provider: "HMR", status: "CONFIRMED" },
        orderBy: { createdAt: "desc" },
        select: { id: true, applicationNumber: true, createdAt: true, payload: true },
      })
    ).filter((app) => {
      const customer = (app.payload as { customer?: { email?: string } } | null)?.customer;
      return customer?.email?.toLowerCase() === email;
    });
    const formattedHmrBookings = hmrBookings.map((app) => {
      const payload = app.payload as {
        policyNumber?: string;
        policyUrl?: string | null;
        product?: { title?: string; contractBegin?: string; contractEnd?: string };
      };
      return {
        id: app.id,
        orderId: app.applicationNumber,
        provider: "HMR",
        status: "insured",
        createdAt: app.createdAt,
        isDak: false,
        hmr: {
          policyNumber: payload.policyNumber ?? "",
          productTitle: payload.product?.title ?? "",
          contractBegin: payload.product?.contractBegin ?? "",
          contractEnd: payload.product?.contractEnd ?? "",
          // Only ever link to HanseMerkur's own servers.
          policyUrl: /^https:\/\/[a-z0-9.-]+\.hmrv\.de\//i.test(payload.policyUrl ?? "") ? payload.policyUrl : null,
        },
      };
    });

    /**
     * MERGE ALL
     */
const mergedApplications = [
  ...ownApplications,
  ...formattedInsuranceApps,
  ...formattedHmrBookings,
].sort(
  (a: any, b: any) =>
    new Date(b.createdAt).getTime() -
    new Date(a.createdAt).getTime()
);

console.log("✅ Total merged applications:", mergedApplications.length);

    return NextResponse.json(mergedApplications);
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        error: "Failed to fetch applications",
      },
      {
        status: 500,
      },
    );
  }
}

/** Only what the customer needs: TK's membership status and known actions. */
function tkCustomerStatus(status?: TkStatus) {
  if (!status) return null;
  return {
    status: status.mitgliedsStatus,
    actions: status.aktionen.map((item) => TK_ACTION_TEXT[item.aktion]).filter(Boolean),
    changedAt: status.changedAt,
  };
}
