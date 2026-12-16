import { checkPageAccess } from "@/lib/pageAccess";
import { AccessGate } from "@/components/AccessGate";
import { LoaPage } from "./LoaView";

export const metadata = { title: "Leave of Absence — Migros Corporation" };
export const dynamic = "force-dynamic";

export default async function LoaRoute() {
  // Same rule the top bar used: any "loa.*" permission opens the page.
  const access = await checkPageAccess((perms) => [...perms].some((p) => p.startsWith("loa.")));
  if (access.status !== "ok") return <AccessGate reason={access.status} why={access.reason} area="the LOA page" />;
  return <LoaPage staff={access.staff} />;
}
