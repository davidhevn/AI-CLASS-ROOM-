"use client";

import { Button, Card, Input, Pill, Text } from "@notebooklm/ui";
import { useAuth, useLocale } from "@notebooklm/ui/contexts";
import { useState } from "react";
import { getSettingsCopy, translateSettingsError } from "../../i18n/settings";
import { SettingsSection } from "./SettingsSection";

export function ProfileView() {
  const auth = useAuth();
  const { locale } = useLocale();
  const copy = getSettingsCopy(locale);
  const user = auth.user;
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<
    { kind: "ok"; text: string } | { kind: "error"; text: string } | null
  >(null);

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

  return (
    <SettingsSection
      tagline={copy.pages.profile.tagline}
      title={copy.pages.profile.title}
      description={copy.pages.profile.description}
    >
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
