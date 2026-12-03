import { QueryClientProvider } from "@tanstack/react-query";
import { Outlet } from "@tanstack/react-router";
import { ThemeProvider } from "./lib/theme.jsx";
import { FirebaseProvider } from "./components/firebase-provider.jsx";
import { OfflineIndicator } from "./components/pwa-controls.jsx";

// Actual application root used by the TanStack Start route.
export default function App({ queryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <FirebaseProvider>
          <Outlet />
          <OfflineIndicator />
        </FirebaseProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
