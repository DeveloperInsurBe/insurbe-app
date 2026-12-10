"use client";

import { type FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  BellRing,
  CircleHelp,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { DAK_EMAIL_PREFS, type DakEmailPrefColumn, type DakEmailPrefs } from "@/lib/dak/notificationPrefs";
import { api, BASE } from "../../_lib/client";
import { useReviewer } from "../../_components/PortalShell";
import { Button, PageHeader, Panel, ProfileAvatar } from "../../_components/ui";

type Tab = "profile" | "security" | "notifications";

const TABS: { id: Tab; label: string; icon: typeof UserRound }[] = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "notifications", label: "Notifications", icon: BellRing },
];

const isTab = (value: string | null): value is Tab => TABS.some((tab) => tab.id === value);

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-300 transition focus:border-violet-400 focus:outline-none focus:ring-4 focus:ring-violet-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 md:grid-cols-[200px_1fr] md:gap-6">
      <div>
        <label htmlFor={id} className="text-sm font-medium text-slate-900">
          {label}
        </label>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        placeholder="••••••••••••"
        className={`${inputClass} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

/** Accessible on/off switch. */
function Toggle({
  id,
  checked,
  disabled,
  onChange,
  labelledBy,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
  labelledBy: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20 disabled:cursor-wait disabled:opacity-60 ${
        checked ? "bg-violet-600" : "bg-slate-200"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-transform ${
          checked ? "translate-x-[22px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function NotificationSettings({
  prefs,
  saving,
  onChange,
}: {
  prefs: DakEmailPrefs | null;
  saving: DakEmailPrefColumn | null;
  onChange: (column: DakEmailPrefColumn, value: boolean) => void;
}) {
  const allOff = prefs !== null && DAK_EMAIL_PREFS.every(({ column }) => !prefs[column]);

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-violet-600" aria-hidden /> Email notifications
        </span>
      }
    >
      <div className="px-5 pt-4">
        <p className="text-sm text-slate-600">
          Choose which emails you get. Changes are saved straight away and only apply to your account.
        </p>
      </div>

      <AnimatePresence initial={false}>
        {allOff && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden px-5"
          >
            <div role="alert" className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              <p>
                <b>All emails are off.</b> You will not get any emails from the DAK portal. New applications, customer replies
                and overdue requests will only show in the portal.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ul className="mt-2 divide-y divide-slate-100">
        {DAK_EMAIL_PREFS.map(({ column, label, description }) => {
          const labelId = `dak-pref-${column}-label`;
          return (
            <li key={column} className="flex items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p id={labelId} className="text-sm font-medium text-slate-900">
                  {label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>
              </div>
              {prefs ? (
                <Toggle
                  id={`dak-pref-${column}`}
                  labelledBy={labelId}
                  checked={prefs[column]}
                  disabled={saving === column}
                  onChange={(value) => onChange(column, value)}
                />
              ) : (
                <span className="h-6 w-11 shrink-0 animate-pulse rounded-full bg-slate-100" aria-hidden />
              )}
            </li>
          );
        })}
      </ul>

      <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-xs text-slate-500">
        This only changes emails. The bell in the portal still shows every update.
      </div>
    </Panel>
  );
}

function SideCard({
  title,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  icon: typeof UserRound;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Panel className={className}>
      <div className="p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
          {title}
        </p>
        <div className="mt-4">{children}</div>
      </div>
    </Panel>
  );
}

function AccountPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();
  const reviewer = useReviewer();
  const [tab, setTab] = useState<Tab>("profile");
  const [firstName, setFirstName] = useState(reviewer.firstName);
  const [lastName, setLastName] = useState(reviewer.lastName);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState<DakEmailPrefs | null>(null);
  const [savingPref, setSavingPref] = useState<DakEmailPrefColumn | null>(null);

  const displayName = [firstName, lastName].filter(Boolean).join(" ") || reviewer.name;

  // ?tab=notifications (link in the profile menu) opens that tab.
  useEffect(() => {
    const requested = searchParams.get("tab");
    if (isTab(requested)) setTab(requested);
  }, [searchParams]);

  useEffect(() => {
    api<{ prefs: DakEmailPrefs }>("/account/notifications")
      .then(({ prefs }) => setPrefs(prefs))
      .catch((error) => toast.error((error as Error).message));
  }, []);

  const selectTab = (next: Tab) => {
    setTab(next);
    router.replace(next === "profile" ? `${BASE}/account` : `${BASE}/account?tab=${next}`, { scroll: false });
  };

  const changePref = useCallback(
    async (column: DakEmailPrefColumn, value: boolean) => {
      if (!prefs) return;
      const previous = prefs;
      setPrefs({ ...prefs, [column]: value });
      setSavingPref(column);
      try {
        const result = await api<{ prefs: DakEmailPrefs }>("/account/notifications", {
          method: "PATCH",
          json: { [column]: value },
        });
        setPrefs(result.prefs);
        const label = DAK_EMAIL_PREFS.find((pref) => pref.column === column)?.label ?? "Setting";
        toast.success(`${label} emails ${value ? "on" : "off"}`);
      } catch (error) {
        setPrefs(previous);
        toast.error((error as Error).message);
      } finally {
        setSavingPref(null);
      }
    },
    [prefs],
  );

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api("/account", { method: "PATCH", json: { firstName, lastName } });
      toast.success("Profile saved");
      router.refresh();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const updatePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) return toast.error("The new passwords do not match.");
    setSaving(true);
    try {
      await api("/account", { method: "POST", json: { currentPassword, newPassword } });
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const emailsOn = prefs ? DAK_EMAIL_PREFS.filter(({ column }) => prefs[column]).length : null;

  return (
    <>
      <PageHeader title="Account & Security" subtitle="Manage your profile, sign-in and email notifications" />

      <div className="space-y-6">
        {/* PROFILE CARD */}
        <Panel>
          <div className="relative h-28 overflow-hidden bg-gradient-to-r from-[#5b21b6] via-[#8b2be2] to-[#c084fc] sm:h-32">
            <div
              className="absolute inset-0 opacity-20"
              style={{ backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1px)", backgroundSize: "18px 18px" }}
              aria-hidden
            />
            <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
          </div>
          <div className="flex flex-col items-center gap-4 px-5 pb-6 text-center sm:flex-row sm:items-end sm:px-6 sm:text-left">
            <div className="-mt-12 rounded-full bg-white p-1.5 shadow-lg shadow-violet-500/10">
              <ProfileAvatar size="xl" online />
            </div>
            <div className="min-w-0 flex-1 sm:pb-1">
              <p className="truncate text-xl font-semibold text-slate-900">{displayName}</p>
              <p className="mt-0.5 flex items-center justify-center gap-1.5 text-sm text-slate-500 sm:justify-start">
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{reviewer.email}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:pb-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 ring-1 ring-inset ring-violet-600/15">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> DAK Reviewer
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/15">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden /> Active
              </span>
            </div>
          </div>
        </Panel>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* MAIN */}
          <div className="min-w-0 space-y-6">
            <div
              role="tablist"
              aria-label="Account sections"
              className="-mx-1 flex gap-1 overflow-x-auto border-b border-slate-200 px-1 [scrollbar-width:none]"
            >
              {TABS.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => selectTab(id)}
                    className={`relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                      active ? "text-violet-700" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    {label}
                    {active && (
                      <motion.span
                        layoutId="dak-account-tab"
                        className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-violet-600"
                        aria-hidden
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                role="tabpanel"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                {tab === "profile" && (
                  <Panel title="Profile" padded>
                    <form onSubmit={saveProfile} className="space-y-6">
                      <Field id="dak-first-name" label="First name" hint="Your name is shown in the activity log.">
                        <input
                          id="dak-first-name"
                          required
                          maxLength={80}
                          value={firstName}
                          onChange={(event) => setFirstName(event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field id="dak-last-name" label="Last name">
                        <input
                          id="dak-last-name"
                          maxLength={80}
                          value={lastName}
                          onChange={(event) => setLastName(event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field id="dak-account-email" label="Email address" hint="Email changes require InsurBe administrator support.">
                        <div className="relative">
                          <input id="dak-account-email" value={reviewer.email} disabled className={`${inputClass} pr-10`} />
                          <Lock className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                        </div>
                      </Field>
                      <div className="flex justify-end border-t border-slate-100 pt-5">
                        <Button type="submit" variant="primary" loading={saving}>
                          Save changes
                        </Button>
                      </div>
                    </form>
                  </Panel>
                )}

                {tab === "security" && (
                  <Panel
                    title={
                      <span className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-violet-600" aria-hidden /> Password
                      </span>
                    }
                    padded
                  >
                    <form onSubmit={updatePassword} className="space-y-6">
                      <Field id="dak-current-password" label="Current password">
                        <PasswordInput
                          id="dak-current-password"
                          value={currentPassword}
                          onChange={setCurrentPassword}
                          autoComplete="current-password"
                        />
                      </Field>
                      <Field id="dak-new-password" label="New password" hint="Use at least 12 characters.">
                        <PasswordInput id="dak-new-password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
                      </Field>
                      <Field id="dak-confirm-password" label="Confirm new password">
                        <PasswordInput
                          id="dak-confirm-password"
                          value={confirmPassword}
                          onChange={setConfirmPassword}
                          autoComplete="new-password"
                        />
                      </Field>
                      <div className="flex justify-end border-t border-slate-100 pt-5">
                        <Button type="submit" variant="primary" loading={saving}>
                          Update password
                        </Button>
                      </div>
                    </form>
                  </Panel>
                )}

                {tab === "notifications" && (
                  <NotificationSettings prefs={prefs} saving={savingPref} onChange={changePref} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* SIDE (below the form on smaller screens) */}
          <aside
            className={`grid gap-6 xl:sticky xl:top-24 xl:grid-cols-1 xl:self-start ${
              tab === "notifications" ? "" : "sm:grid-cols-2"
            }`}
          >
            {/* On smaller screens this would repeat the open Notifications tab. */}
            <SideCard
              title="Email notifications"
              icon={BellRing}
              className={tab === "notifications" ? "hidden xl:block" : ""}
            >
              {prefs === null ? (
                <div className="space-y-2" aria-hidden>
                  {DAK_EMAIL_PREFS.map(({ column }) => (
                    <div key={column} className="h-4 animate-pulse rounded bg-slate-100" />
                  ))}
                </div>
              ) : (
                <>
                  <ul className="space-y-2.5">
                    {DAK_EMAIL_PREFS.map(({ column, label }) => (
                      <li key={column} className="flex items-center justify-between gap-3 text-sm">
                        <span className="truncate text-slate-600">{label}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            prefs[column] ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {prefs[column] ? "On" : "Off"}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-slate-500">
                    {emailsOn === 0 ? "You get no emails right now." : `${emailsOn} of ${DAK_EMAIL_PREFS.length} emails on.`}
                  </p>
                </>
              )}
              {tab !== "notifications" && (
                <button
                  type="button"
                  onClick={() => selectTab("notifications")}
                  className="mt-4 inline-flex w-full items-center justify-center rounded-xl border border-violet-200 bg-violet-50/60 px-3 py-2 text-sm font-medium text-violet-700 transition hover:bg-violet-100"
                >
                  Manage notifications
                </button>
              )}
            </SideCard>

            <SideCard title="Keep your account safe" icon={ShieldCheck}>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-violet-400" aria-hidden />
                  Use a long password (12+ characters) that you don&apos;t use anywhere else.
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-violet-400" aria-hidden />
                  Sign out on shared computers.
                </li>
              </ul>
              <div className="mt-4 flex flex-col gap-2">
                {tab !== "security" && (
                  <button
                    type="button"
                    onClick={() => selectTab("security")}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    <KeyRound className="h-4 w-4" aria-hidden /> Change password
                  </button>
                )}
                <Link
                  href={`${BASE}/help`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <CircleHelp className="h-4 w-4" aria-hidden /> Help & Support
                </Link>
              </div>
            </SideCard>
          </aside>
        </div>
      </div>
    </>
  );
}

export default function DakAccountPage() {
  return (
    <Suspense>
      <AccountPage />
    </Suspense>
  );
}
