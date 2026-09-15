import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileClient from "@/components/profile/ProfileClient";

export const metadata = { title: "Hồ sơ cá nhân | AI Class Room" };

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, avatar_url, created_at")
    .eq("id", user.id)
    .single();

  return (
    <div className="db-main">
      <div className="db-topbar">
        <div>
          <p className="db-topbar-title">Hồ sơ cá nhân</p>
          <p className="db-topbar-subtitle">Quản lý thông tin tài khoản của bạn</p>
        </div>
      </div>
      <div className="db-content">
        <ProfileClient
          userId={user.id}
          email={user.email || ""}
          initialFullName={profile?.full_name || ""}
          initialAvatarUrl={profile?.avatar_url || null}
          role={profile?.role || "student"}
          joinedAt={profile?.created_at || (user as any).created_at || (user as any).createdAt || new Date().toISOString()}
        />
      </div>
    </div>
  );
}
