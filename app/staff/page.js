import { checkPageAccess } from "@/lib/pageAccess";
import { AccessGate } from "@/components/AccessGate";
import { StaffPanel } from "@/components/staff/StaffPanel";

export const metadata = { title: "Staff panel — Migros Corporation" };
export const dynamic = "force-dynamic"; // depends on the session cookie

export default async function StaffPage() {
  const access = await checkPageAccess(); // any staff permission is enough
  if (access.status !== "ok") return <AccessGate reason={access.status} why={access.reason} area="the staff panel" />;
  return <StaffPanel staff={access.staff} />;
}
