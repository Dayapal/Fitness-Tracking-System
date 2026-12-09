import "@repmetrics/shared/browser-validation";
import { useLayoutEffect } from "react";
import { Outlet } from "react-router";
import { useTheme } from "../ui/theme.tsx";
import { AuthProvider, useAuth } from "./session.tsx";

function AccountTheme() {
  const { state } = useAuth();
  const { selectTheme } = useTheme();
  const theme = state.status === "signed-in" ? state.session.user.preferences.theme : null;
  useLayoutEffect(() => {
    if (theme) selectTheme(theme);
  }, [selectTheme, theme]);
  return <Outlet />;
}

export default function AccountLayout() {
  return (
    <AuthProvider>
      <AccountTheme />
    </AuthProvider>
  );
}
