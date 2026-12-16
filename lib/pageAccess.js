import { cookies } from "next/headers";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { getStaffContextDetailed } from "@/lib/staffAuth";

// Server-side permission check for protected pages. Run it inside the page
// (Server Component) so nothing from the protected view is ever sent to a
// browser that isn't allowed to see it.
//
// Returns:
//   { status: "anonymous" }                      - no valid session cookie
//   { status: "forbidden" }                      - signed in, but not allowed
//   { status: "ok", staff: { username, role, permissions: [...] } }
//
// `test(permissionsSet)` is optional; return true if the permissions are enough
// for the page. Without it, any staff permission is enough.
export async function checkPageAccess(test) {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return { status: "anonymous" };

  // getStaffContext only needs req.cookies.get(), which cookies() also offers.
  const { ctx, reason } = await getStaffContextDetailed({ cookies: cookieStore });
  if (!ctx) return { status: "forbidden", reason };
  if (test && !test(ctx.permissions)) return { status: "forbidden" };

  return {
    status: "ok",
    staff: { username: ctx.username, role: ctx.role, permissions: [...ctx.permissions] },
  };
}
