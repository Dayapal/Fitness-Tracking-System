import {
  ChevronRight,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  Compass,
  Dumbbell,
  LayoutDashboard,
  Layers,
  ListChecks,
  LogOut,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Target,
  Timer,
  Trophy,
  UserRound,
} from "lucide-react";
import { Suspense, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { useAuth } from "../auth/session.tsx";
import { Brand } from "../ui/brand.tsx";
import { Button } from "../ui/button.tsx";
import { cn } from "../ui/classes.ts";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../ui/menu.tsx";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "../ui/sheet.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { ThemeMenu } from "../ui/theme.tsx";
import { useActiveWorkout } from "../workouts/api.ts";
import { WorkspaceData } from "./data.tsx";

const destinations = [
  { to: "/app/dashboard", label: "Overview", Icon: LayoutDashboard },
  { to: "/app/workouts", label: "Workouts", Icon: ClipboardList },
  { to: "/app/templates", label: "Templates", Icon: Layers },
  { to: "/app/plans", label: "Plans", Icon: ListChecks },
  { to: "/app/explore", label: "Explore & Learn", Icon: Compass },
  { to: "/app/exercises", label: "Exercises", Icon: Dumbbell },
  { to: "/app/analytics", label: "Analytics", Icon: ChartNoAxesCombined },
  { to: "/app/calendar", label: "Calendar", Icon: CalendarDays },
  { to: "/app/records", label: "Records", Icon: Trophy },
  { to: "/app/goals", label: "Goals", Icon: Target },
  { to: "/app/settings", label: "Preferences", Icon: SlidersHorizontal },
  { to: "/app/profile", label: "Profile", Icon: UserRound },
] as const;

function WorkspaceNav({
  compact = false,
  inSheet = false,
  hasDraft,
}: {
  compact?: boolean;
  inSheet?: boolean;
  hasDraft: boolean;
}) {
  const links = hasDraft
    ? [...destinations, { to: "/app/workouts/active", label: "Resume workout", Icon: Timer }]
    : destinations;
  return (
    <nav aria-label="Workspace" className="grid gap-1 px-1">
      {links.map(({ to, label, Icon }) => {
        const link = (
          <NavLink
            to={to}
            end={hasDraft && to === "/app/workouts"}
            title={compact ? label : undefined}
            aria-label={label}
            className={({ isActive }) =>
              cn(
                "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted hover:bg-selected hover:text-ink",
                isActive && "bg-selected font-semibold text-accent",
                compact && "justify-center px-0",
              )
            }
          >
            <Icon className="size-[1.1rem] shrink-0" aria-hidden="true" />
            {!compact && label}
          </NavLink>
        );
        return inSheet ? (
          <SheetClose key={to} asChild>
            {link}
          </SheetClose>
        ) : (
          <div key={to}>{link}</div>
        );
      })}
    </nav>
  );
}

export function AppShell() {
  const { state } = useAuth();
  if (state.status !== "signed-in") return null;
  if (!state.session.user.onboardedAt) return <Navigate to="/app/onboarding" replace />;
  return (
    <WorkspaceData key={state.session.user.id}>
      <AppShellContent />
    </WorkspaceData>
  );
}

function AppShellContent() {
  const auth = useAuth();
  const active = useActiveWorkout();
  const { pathname } = useLocation();
  const [compact, setCompact] = useState(false);
  const [error, setError] = useState<string>();
  const [signingOut, setSigningOut] = useState(false);
  if (auth.state.status !== "signed-in") return null;

  const { user } = auth.state.session;
  const current =
    destinations.find(({ to }) => to === pathname || pathname.startsWith(`${to}/`))?.label ??
    "Workspace";
  const initials = user.displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();

  async function signOut() {
    setError(undefined);
    setSigningOut(true);
    try {
      await auth.signOut();
    } catch (error) {
      setError(getAuthErrorMessage(error));
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-dvh bg-page md:flex">
      <a
        href="#workspace-main"
        className="sr-only fixed z-50 rounded-md bg-surface p-3 focus:not-sr-only focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface px-3 py-4 md:flex",
          compact ? "w-[4.75rem]" : "w-[14rem]",
        )}
      >
        <Brand to="/app/dashboard" compact={compact} className={cn("mx-2", compact && "mx-auto")} />
        <div id="desktop-workspace-navigation" className="mt-7 min-h-0 overflow-y-auto py-1">
          <WorkspaceNav compact={compact} hasDraft={Boolean(active.data)} />
        </div>
        <Button
          variant="quiet"
          className={cn("mt-auto", !compact && "justify-start")}
          size={compact ? "icon" : "default"}
          aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          aria-controls="desktop-workspace-navigation"
          aria-expanded={!compact}
          onClick={() => setCompact((value) => !value)}
        >
          {compact ? (
            <PanelLeftOpen aria-hidden="true" />
          ) : (
            <>
              <PanelLeftClose aria-hidden="true" /> Collapse sidebar
            </>
          )}
        </Button>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-border bg-surface">
          <div className="flex min-h-16 items-center justify-between gap-2 px-3 sm:px-6 lg:px-9">
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="quiet" size="icon" aria-label="Open navigation">
                    <MenuIcon aria-hidden="true" />
                  </Button>
                </SheetTrigger>
                <SheetContent>
                  <SheetTitle className="pr-12 text-lg font-semibold">Workspace</SheetTitle>
                  <SheetDescription className="sr-only">
                    Navigate between workspace pages.
                  </SheetDescription>
                  <div className="mt-7">
                    <WorkspaceNav inSheet hasDraft={Boolean(active.data)} />
                  </div>
                </SheetContent>
              </Sheet>
              <Brand to="/app/dashboard" />
            </div>
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm md:flex">
              {current === "Overview" ? (
                <span className="text-muted">Workspace</span>
              ) : (
                <Link
                  className="rounded-sm text-muted underline-offset-4 hover:underline"
                  to="/app/dashboard"
                >
                  Workspace
                </Link>
              )}
              <ChevronRight className="size-3.5 text-muted" aria-hidden="true" />
              <span aria-current="page" className="font-semibold">
                {current}
              </span>
            </nav>
            <div className="flex shrink-0 items-center gap-1">
              <ThemeMenu
                onChoose={(theme) => {
                  setError(undefined);
                  void auth
                    .savePreferences({ preferences: { theme } })
                    .catch((error) => setError(getAuthErrorMessage(error)));
                }}
              />
              <Menu>
                <MenuTrigger asChild>
                  <Button variant="quiet" size="icon" aria-label={`${initials}, Account menu`}>
                    <span
                      aria-hidden="true"
                      className="grid size-8 place-items-center overflow-hidden rounded-full bg-selected px-1 text-xs text-accent"
                    >
                      {initials}
                    </span>
                  </Button>
                </MenuTrigger>
                <MenuContent aria-label="Account actions">
                  <MenuItem asChild>
                    <Link to="/app/profile">
                      <UserRound aria-hidden="true" /> Profile
                    </Link>
                  </MenuItem>
                  <MenuItem asChild>
                    <Link to="/app/settings">
                      <SlidersHorizontal aria-hidden="true" /> Preferences
                    </Link>
                  </MenuItem>
                  <MenuItem disabled={signingOut} onSelect={() => void signOut()}>
                    <LogOut aria-hidden="true" /> {signingOut ? "Signing out…" : "Sign out"}
                  </MenuItem>
                </MenuContent>
              </Menu>
            </div>
          </div>
        </header>
        <main
          id="workspace-main"
          tabIndex={-1}
          className="mx-auto max-w-7xl px-4 py-7 focus:outline-none sm:px-6 sm:py-9 lg:px-9"
        >
          {error && (
            <div className="mb-4">
              <ErrorNotice>{error}</ErrorNotice>
            </div>
          )}
          <Suspense fallback={<LoadingState />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
