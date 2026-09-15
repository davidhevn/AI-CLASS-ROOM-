"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface Props {
  userId: string;
  email: string;
  initialFullName: string;
  initialAvatarUrl: string | null;
  role: string;
  joinedAt: string;
}

const ROLE_LABELS: Record<string, string> = {
  student: "Sinh viên",
  teacher: "Giảng viên",
  admin: "Quản trị viên",
};

export default function ProfileClient({
  userId,
  email,
  initialFullName,
  initialAvatarUrl,
  role,
  joinedAt,
}: Props) {
  const [fullName, setFullName] = useState(initialFullName);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl || "");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Password change
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const supabase = createClient();
  const initial = fullName.charAt(0).toUpperCase() || email.charAt(0).toUpperCase();

  const saveProfile = async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName, avatar_url: avatarUrl || null })
        .eq("id", userId);
      if (error) throw error;
      setSaveMsg({ type: "ok", text: "Đã lưu thông tin thành công!" });
    } catch (e) {
      setSaveMsg({ type: "err", text: e instanceof Error ? e.message : "Lỗi lưu thông tin" });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!newPw || newPw !== confirmPw) {
      setPwMsg({ type: "err", text: "Mật khẩu mới không khớp hoặc để trống" });
      return;
    }
    if (newPw.length < 8) {
      setPwMsg({ type: "err", text: "Mật khẩu phải có ít nhất 8 ký tự" });
      return;
    }
    setPwSaving(true);
    setPwMsg(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Phiên đăng nhập hết hạn, vui lòng đăng nhập lại");
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
      const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`,
          "apikey": anonKey,
        },
        body: JSON.stringify({ password: newPw }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.msg || errData.message || "Lỗi đổi mật khẩu");
      }
      setPwMsg({ type: "ok", text: "Đã đổi mật khẩu thành công!" });
      setOldPw(""); setNewPw(""); setConfirmPw("");
    } catch (e) {
      setPwMsg({ type: "err", text: e instanceof Error ? e.message : "Lỗi đổi mật khẩu" });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="profile-layout">
      {/* Left: Avatar & Identity */}
      <div className="profile-left">
        <div className="profile-avatar-wrap">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Avatar" className="profile-avatar-img" />
          ) : (
            <div className="profile-avatar-placeholder">{initial}</div>
          )}
        </div>
        <h2 className="profile-name">{fullName || email}</h2>
        <span className="profile-role-badge">{ROLE_LABELS[role] || role}</span>
        <p className="profile-email">{email}</p>
        <p className="profile-joined">
          Tham gia từ{" "}
          {new Date(joinedAt).toLocaleDateString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          })}
        </p>
      </div>

      {/* Right: Edit forms */}
      <div className="profile-right">
        {/* Personal info card */}
        <div className="profile-card">
          <h3 className="profile-card-title">Thông tin cá nhân</h3>

          <label className="profile-label">Họ và tên</label>
          <input
            id="profile-fullname"
            className="profile-input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nhập họ và tên..."
          />

          <label className="profile-label">URL Ảnh đại diện</label>
          <input
            id="profile-avatar-url"
            className="profile-input"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="https://..."
          />

          <label className="profile-label">Email</label>
          <input className="profile-input profile-input--readonly" value={email} readOnly />

          <label className="profile-label">Vai trò</label>
          <input className="profile-input profile-input--readonly" value={ROLE_LABELS[role] || role} readOnly />

          {saveMsg && (
            <div className={`profile-msg profile-msg--${saveMsg.type}`}>{saveMsg.text}</div>
          )}

          <button
            id="btn-save-profile"
            className="profile-save-btn"
            onClick={saveProfile}
            disabled={saving}
          >
            {saving ? "Đang lưu..." : "Lưu thông tin"}
          </button>
        </div>

        {/* Password card */}
        <div className="profile-card">
          <h3 className="profile-card-title">Đổi mật khẩu</h3>

          <label className="profile-label">Mật khẩu mới</label>
          <input
            id="profile-new-pw"
            className="profile-input"
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            autoComplete="new-password"
          />

          <label className="profile-label">Xác nhận mật khẩu mới</label>
          <input
            id="profile-confirm-pw"
            className="profile-input"
            type="password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
            autoComplete="new-password"
          />

          {pwMsg && (
            <div className={`profile-msg profile-msg--${pwMsg.type}`}>{pwMsg.text}</div>
          )}

          <button
            id="btn-change-password"
            className="profile-save-btn"
            onClick={changePassword}
            disabled={pwSaving || !newPw || !confirmPw}
          >
            {pwSaving ? "Đang đổi..." : "Đổi mật khẩu"}
          </button>
        </div>
      </div>
    </div>
  );
}
