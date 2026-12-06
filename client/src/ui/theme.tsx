import { themeSchema } from "@repmetrics/shared";
import type { Theme } from "@repmetrics/shared";
import { Laptop, Moon, Sun } from "lucide-react";
import { createContext, useContext, useLayoutEffect, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "./button.tsx";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "./menu.tsx";

const storageKey = "repmetrics-theme";
const appearance = createContext<{ theme: Theme; selectTheme: (theme: Theme) => void } | null>(
  null,
);

function readTheme(): Theme {
  try {
    const value = themeSchema.safeParse(window.localStorage.getItem(storageKey));
    if (value.success) return value.data;
  } catch {
    return "system";
  }
  return "system";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState(readTheme);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(storageKey, theme);
    } catch {
      // The current theme still works when browser storage is unavailable.
    }
  }, [theme]);

  return (
    <appearance.Provider value={{ theme, selectTheme: setTheme }}>{children}</appearance.Provider>
  );
}

export function useTheme() {
  const context = useContext(appearance);
  if (!context) throw new Error("Missing theme provider.");
  return context;
}

const themes = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Laptop },
] as const;

export function ThemeMenu({ onChoose }: { onChoose?: (theme: Theme) => void }) {
  const { theme, selectTheme } = useTheme();
  const Current = themes.find((choice) => choice.value === theme)?.Icon ?? Laptop;
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button aria-label="Appearance" variant="quiet" size="icon">
          <Current aria-hidden="true" />
        </Button>
      </MenuTrigger>
      <MenuContent aria-label="Appearance choices">
        <MenuRadioGroup
          value={theme}
          onValueChange={(value) => {
            const parsed = themeSchema.safeParse(value);
            if (parsed.success && parsed.data !== theme) (onChoose ?? selectTheme)(parsed.data);
          }}
        >
          {themes.map(({ value, label, Icon }) => (
            <MenuRadioItem value={value} key={value}>
              <Icon aria-hidden="true" />
              {label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
