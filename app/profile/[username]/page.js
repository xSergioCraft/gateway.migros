import Link from "next/link";
import ProfileView from "./ProfileView";

export const metadata = { title: "Profile — Migros Corporation" };
export const dynamic = "force-dynamic";

export default function ProfilePage({ params }) {
  const username = decodeURIComponent(params.username || "");
  return (
    <div className="pf-page">
      <Link href="/" className="back-link">&larr; Back to home</Link>
      <ProfileView username={username} />
    </div>
  );
}
