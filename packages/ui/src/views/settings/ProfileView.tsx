"use client";

import { Button, Card, Input, Pill, Text } from "@notebooklm/ui";
import { getAuthRole, useAuth, useLocale } from "@notebooklm/ui/contexts";
import { trpc } from "@notebooklm/ui/trpc/client";
import { useState } from "react";
import { getSettingsCopy, translateSettingsError } from "../../i18n/settings";
import { SettingsSection } from "./SettingsSection";

export function ProfileView() {
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const copy = getSettingsCopy(locale);
  const user = auth.user;
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<
    { kind: "ok"; text: string } | { kind: "error"; text: string } | null
  >(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<
    { kind: "ok"; text: string } | { kind: "error"; text: string } | null
  >(null);
  const clearMustChange = trpc.classroom.clearMustChangePassword.useMutation();

  if (!user) return null;

  const dirty =
    name.trim() !== (user.name ?? "").trim() && name.trim().length > 0;

  async function handleSave() {
    if (!dirty || saving) return;
    setSaving(true);
    setMessage(null);
    const r = await auth.updateProfile({ name: name.trim() });
    setSaving(false);
    if (r.error) {
      setMessage({ kind: "error", text: translateSettingsError(r.error, locale) });
    } else {
      setMessage({ kind: "ok", text: copy.common.saved });
    }
  }

  const initial = (user.name?.[0] ?? user.email[0] ?? "?").toUpperCase();
  const role = getAuthRole(user);

  async function handleChangePassword() {
    if (!user || !auth.changePassword || pwSaving) return;
    const wasTempPassword = Boolean(user.mustChangePassword);
    if (!currentPassword || newPassword.length < 6) {
      setPwMessage({
        kind: "error",
        text: en
          ? "New password must be at least 6 characters."
          : "Mật khẩu mới phải có ít nhất 6 ký tự.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMessage({
        kind: "error",
        text: en ? "Passwords do not match." : "Mật khẩu xác nhận không khớp.",
      });
      return;
    }
    setPwSaving(true);
    setPwMessage(null);
    const res = await auth.changePassword({
      currentPassword,
      newPassword,
    });
    if (res.error) {
      setPwSaving(false);
      setPwMessage({ kind: "error", text: res.error });
      return;
    }
    if (wasTempPassword) {
      await clearMustChange.mutateAsync().catch(() => {});
    }
    setPwSaving(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPwMessage({
      kind: "ok",
      text: en ? "Password updated successfully." : "Đổi mật khẩu thành công.",
    });
  }

  return (
    <SettingsSection
      tagline={copy.pages.profile.tagline}
      title={copy.pages.profile.title}
      description={copy.pages.profile.description}
    >
      {user.mustChangePassword && (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-3">
          <span className="material-symbols-outlined text-lg shrink-0 mt-0.5">
            key
          </span>
          <div>
            <p className="font-semibold">
              {en
                ? "Please update your temporary password"
                : "Vui lòng đổi mật khẩu tạm thời của bạn"}
            </p>
            <p className="text-xs opacity-90 mt-0.5">
              {en
                ? "Your teacher created this account with a temporary password. Change it below to secure your account."
                : "Tài khoản này được giáo viên cấp mật khẩu tạm. Hãy đổi sang mật khẩu riêng bên dưới."}
            </p>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 lg:gap-10">
        {/* Avatar + summary */}
        <Card variant="default" padding="lg" className="flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-full bg-accent flex items-center justify-center mb-4">
            {user.image ? (
              // biome-ignore lint/performance/noImgElement: avatar is a small remote image; next/image overkill
              <img
                src={user.image}
                alt=""
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <span className="text-3xl font-medium text-fg-on-accent">
                {initial}
              </span>
            )}
          </div>
          <p className="font-medium text-fg truncate w-full">
            {user.name || copy.profile.unnamed}
          </p>
          <Text
            variant="meta"
            tone="muted"
            as="span"
            className="mt-1 truncate w-full"
          >
            {user.email}
          </Text>
          {user.emailVerified ? (
            <Pill tone="success" className="mt-3">
              <span className="material-symbols-outlined text-[12px]">
                verified
              </span>
              {copy.profile.verified}
            </Pill>
          ) : (
            <Pill tone="warning" className="mt-3">
              <span className="material-symbols-outlined text-[12px]">
                pending
              </span>
              {copy.profile.unverified}
            </Pill>
          )}
        </Card>

        {/* Editable fields */}
        <div className="space-y-6">
          <Field label={copy.profile.displayNameLabel}>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder={copy.profile.displayNamePlaceholder}
            />
          </Field>

          <Field
            label={copy.profile.emailLabel}
            hint={copy.profile.emailHint}
          >
            <Input
              type="email"
              value={user.email}
              readOnly
              className="bg-accent-soft text-fg-muted cursor-not-allowed select-all"
            />
          </Field>

          <Field
            label={en ? "Account role" : "Vai trò tài khoản"}
          >
            <Input
              type="text"
              value={
                role === "student"
                  ? en
                    ? "Student"
                    : "Sinh viên"
                  : role === "admin"
                    ? "Admin"
                    : en
                      ? "Teacher"
                      : "Giáo viên"
              }
              readOnly
              className="bg-accent-soft text-fg-muted cursor-not-allowed"
            />
          </Field>

          <Field
            label={copy.profile.accountIdLabel}
            hint={copy.profile.accountIdHint}
          >
            <Input
              type="text"
              value={user.id}
              readOnly
              className="bg-accent-soft text-fg-muted cursor-not-allowed select-all font-mono text-xs"
            />
          </Field>

          <div className="flex items-center gap-4 pt-2">
            <Button
              variant="soft"
              size="md"
              onClick={handleSave}
              disabled={!dirty || saving}
              className="uppercase tracking-widest text-[10px] font-bold"
            >
              <span className="material-symbols-outlined text-[14px]">
                save
              </span>
              {saving ? copy.common.saving : copy.profile.saveChanges}
            </Button>
            {message ? (
              <Text
                variant="caption"
                tone={message.kind === "ok" ? "success" : "danger"}
                as="span"
              >
                {message.text}
              </Text>
            ) : null}
          </div>

          {auth.changePassword && (
            <div className="pt-6 mt-6 border-t border-border-subtle space-y-4">
              <h3 className="text-sm font-semibold text-fg">
                {en ? "Change password" : "Đổi mật khẩu"}
              </h3>
              <Field label={en ? "Current password" : "Mật khẩu hiện tại"}>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={en ? "New password" : "Mật khẩu mới"}>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
                <Field label={en ? "Confirm new password" : "Xác nhận mật khẩu mới"}>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
              </div>
              <div className="flex items-center gap-4">
                <Button
                  variant="soft"
                  size="md"
                  onClick={handleChangePassword}
                  disabled={pwSaving}
                  className="uppercase tracking-widest text-[10px] font-bold"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    lock_reset
                  </span>
                  {pwSaving
                    ? en
                      ? "Updating..."
                      : "Đang cập nhật..."
                    : en
                      ? "Update password"
                      : "Cập nhật mật khẩu"}
                </Button>
                {pwMessage ? (
                  <Text
                    variant="caption"
                    tone={pwMessage.kind === "ok" ? "success" : "danger"}
                    as="span"
                  >
                    {pwMessage.text}
                  </Text>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </SettingsSection>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: input passed via children, biome can't see through it
    <label className="block">
      <Text variant="caption" tone="muted" className="block mb-2">
        {label}
      </Text>
      {children}
      {hint ? (
        <Text
          variant="body"
          tone="muted"
          className="block mt-1.5 text-xs font-light"
        >
          {hint}
        </Text>
      ) : null}
    </label>
  );
}
