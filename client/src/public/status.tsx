import "@repmetrics/shared/browser-validation";
import { App } from "../App.tsx";
import { Brand } from "../ui/brand.tsx";
import { ThemeMenu } from "../ui/theme.tsx";

export function StatusPage() {
  return (
    <>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-xl items-center justify-between px-5 py-2 sm:px-8">
          <Brand />
          <ThemeMenu />
        </div>
      </header>
      <App />
    </>
  );
}
