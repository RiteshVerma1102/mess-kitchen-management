import { createContext, useContext, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "../components/ui/button.jsx";
const ThemeContext = createContext(null);
const STORAGE_KEY = "foodflow_theme";
export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(() => {
        if (typeof window === "undefined")
            return "system";
        try {
            const saved = window.localStorage.getItem(STORAGE_KEY);
            return saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
        }
        catch {
            return "system";
        }
    });
    const [resolvedTheme, setResolvedTheme] = useState("light");
    useEffect(() => {
        const updateResolved = () => {
            let isDark = false;
            if (theme === "dark") {
                isDark = true;
            }
            else if (theme === "light") {
                isDark = false;
            }
            else {
                isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
            }
            setResolvedTheme(isDark ? "dark" : "light");
            const root = document.documentElement;
            if (isDark) {
                root.classList.add("dark");
            }
            else {
                root.classList.remove("dark");
            }
        };
        updateResolved();
        const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
        const handler = () => {
            if (theme === "system") {
                updateResolved();
            }
        };
        mediaQuery.addEventListener("change", handler);
        return () => mediaQuery.removeEventListener("change", handler);
    }, [theme]);
    const setTheme = (nextTheme) => {
        setThemeState(nextTheme);
        try {
            window.localStorage.setItem(STORAGE_KEY, nextTheme);
        }
        catch {
            // ignore
        }
    };
    const toggleTheme = () => {
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
    };
    return (<ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>);
}
export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        // Graceful fallback if outside provider
        return {
            theme: "system",
            resolvedTheme: "light",
            setTheme: () => { },
            toggleTheme: () => { },
        };
    }
    return context;
}
export function ThemeToggle({ className = "" }) {
    const { resolvedTheme, toggleTheme } = useTheme();
    const isDark = resolvedTheme === "dark";
    return (<Button type="button" variant="ghost" size="sm" onClick={toggleTheme} aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"} className={`min-h-[44px] min-w-[44px] rounded-full border border-border bg-card p-0 text-foreground transition-colors hover:bg-muted ${className}`}>
      {isDark ? <Sun className="size-4 text-warning"/> : <Moon className="size-4 text-primary"/>}
    </Button>);
}
