import { useNavigate } from "react-router-dom";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { useSession, homeFor } from "../lib/session";
import { localizedRole, useI18n } from "../lib/i18n";
import { Avatar } from "../components/ui";

export function AvatarMenu() {
  const { user, logout } = useSession();
  const { language, t } = useI18n();
  const navigate = useNavigate();
  if (!user) return null;

  async function signOut() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="group flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-paper-deep/70"
          aria-label={t("nav.accountMenu")}
        >
          <Avatar name={user.name} />
          <span className="hidden text-left sm:block">
            <span className="block max-w-[140px] truncate text-[12px] font-semibold leading-tight text-ink">
              {user.name}
            </span>
            <span className="block text-[10px] leading-tight text-ink-3">
              {localizedRole(user.role, language)}
            </span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-ink-3 transition-transform duration-200 group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-64 animate-menu rounded-[16px] border border-line bg-surface p-1.5 shadow-lift"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="text-[13px] font-semibold text-ink">{user.name}</p>
            <p className="mt-0.5 text-[11px] text-ink-2">{user.email}</p>
            <p className="mt-0.5 text-[10px] text-ink-3">
              {localizedRole(user.role, language)} {t("role.workspace")}
            </p>
          </div>
          <DropdownMenu.Item
            className="mt-1 flex cursor-pointer items-center gap-2 rounded-[9px] px-3 py-2 text-[13px] text-ink-2 outline-none transition-colors data-[highlighted]:bg-paper data-[highlighted]:text-ink"
            onSelect={() => navigate(user.role === "photographer" ? "/studio?section=profile" : homeFor(user.role))}
          >
            <UserRound className="h-3.5 w-3.5" />
            {user.role === "photographer" ? t("nav.portfolio") : t("nav.openWorkspace")}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className="flex cursor-pointer items-center gap-2 rounded-[9px] px-3 py-2 text-[13px] text-temple outline-none transition-colors data-[highlighted]:bg-temple-soft"
            onSelect={() => void signOut()}
          >
            <LogOut className="h-3.5 w-3.5" />
            {t("nav.signOut")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
