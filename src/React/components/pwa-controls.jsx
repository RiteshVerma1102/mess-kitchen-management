import { useEffect, useState } from "react";
import { Download, Share, PlusSquare, WifiOff, X } from "lucide-react";
import { Button } from "./ui/button.jsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, } from "./ui/dialog.jsx";
export function usePWAInstall() {
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [isInstalled, setIsInstalled] = useState(false);
    const [isIOS, setIsIOS] = useState(false);
    useEffect(() => {
        // Check if running as standalone PWA
        const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
            window.navigator.standalone === true;
        setIsInstalled(isStandalone);
        // Detect iOS
        const ua = window.navigator.userAgent.toLowerCase();
        const isAppleDevice = /iphone|ipad|ipod/.test(ua) && !window.MSStream;
        setIsIOS(isAppleDevice);
        const handleBeforeInstallPrompt = (e) => {
            e.preventDefault();
            setDeferredPrompt(e);
        };
        const handleAppInstalled = () => {
            setIsInstalled(true);
            setDeferredPrompt(null);
        };
        window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
        window.addEventListener("appinstalled", handleAppInstalled);
        return () => {
            window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
            window.removeEventListener("appinstalled", handleAppInstalled);
        };
    }, []);
    const promptInstall = async () => {
        if (deferredPrompt) {
            await deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === "accepted") {
                setIsInstalled(true);
            }
            setDeferredPrompt(null);
        }
    };
    return {
        canInstall: Boolean(deferredPrompt) || (isIOS && !isInstalled),
        isInstalled,
        isIOS,
        promptInstall,
    };
}
export function useOnlineStatus() {
    // Always initialize online on SSR and initial client render so Node 24's
    // global navigator (where navigator.onLine is undefined) never bakes a false
    // "Working offline" banner into server HTML or causes hydration mismatches.
    const [isOnline, setIsOnline] = useState(true);
    useEffect(() => {
        let active = true;
        let controller = null;
        const verifyConnectivity = async () => {
            const browserSaysOnline = typeof navigator !== "undefined" && typeof navigator.onLine === "boolean"
                ? navigator.onLine
                : true;
            if (browserSaysOnline) {
                if (active)
                    setIsOnline(true);
                return;
            }
            // Some browsers, privacy modes, and VMs report navigator.onLine === false
            // even when the app server is reachable; verify via a lightweight probe.
            controller?.abort();
            controller = new AbortController();
            const timeout = window.setTimeout(() => controller?.abort(), 3000);
            try {
                const res = await fetch("/api/health", {
                    method: "GET",
                    cache: "no-store",
                    signal: controller.signal,
                });
                if (active)
                    setIsOnline(res.ok);
            }
            catch {
                if (active)
                    setIsOnline(false);
            }
            finally {
                window.clearTimeout(timeout);
            }
        };
        void verifyConnectivity();
        const handleOnline = () => {
            if (active)
                setIsOnline(true);
        };
        const handleOffline = () => {
            void verifyConnectivity();
        };
        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);
        return () => {
            active = false;
            controller?.abort();
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
        };
    }, []);
    return { isOnline };
}
export function PWAInstallButton({ className = "" }) {
    const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
    const [showIOSModal, setShowIOSModal] = useState(false);
    if (isInstalled || !canInstall) {
        return null;
    }
    const handleClick = () => {
        if (isIOS) {
            setShowIOSModal(true);
        }
        else {
            void promptInstall();
        }
    };
    return (<>
      <Button type="button" variant="outline" size="sm" onClick={handleClick} className={`min-h-[44px] gap-1.5 rounded-full border-primary/40 bg-card px-3 text-xs font-bold text-primary hover:bg-primary-soft ${className}`} aria-label="Install FoodFlow Web App">
        <Download className="size-3.5 shrink-0 text-primary"/>
        <span>Install App</span>
      </Button>

      {/* iOS Safari Instructions Sheet/Dialog */}
      <Dialog open={showIOSModal} onOpenChange={setShowIOSModal}>
        <DialogContent className="max-w-sm rounded-3xl border-border bg-card p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold text-foreground">
              Install FoodFlow on iOS
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Install FoodFlow to your home screen for full-screen dining passes and faster meal
              booking:
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2 text-xs text-foreground">
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/50 p-3">
              <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-card text-primary shadow-xs">
                <Share className="size-4"/>
              </div>
              <p className="leading-snug">
                1. Tap the <strong>Share</strong> button in Safari's bottom toolbar.
              </p>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/50 p-3">
              <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-card text-primary shadow-xs">
                <PlusSquare className="size-4"/>
              </div>
              <p className="leading-snug">
                2. Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
              </p>
            </div>
          </div>

          <Button type="button" className="mt-2 min-h-[44px] w-full rounded-full bg-primary font-bold text-primary-foreground" onClick={() => setShowIOSModal(false)}>
            Got it
          </Button>
        </DialogContent>
      </Dialog>
    </>);
}
export function OfflineIndicator() {
    const { isOnline } = useOnlineStatus();
    const [dismissed, setDismissed] = useState(false);
    useEffect(() => {
        if (isOnline) {
            setDismissed(false);
        }
    }, [isOnline]);
    if (isOnline || dismissed)
        return null;
    return (<div role="status" aria-live="polite" className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-xs font-semibold text-warning shadow-lg backdrop-blur-md">
      <div className="flex items-center gap-2">
        <WifiOff className="size-4 shrink-0 text-warning"/>
        <span>Working offline — scans and preferences saved locally.</span>
      </div>
      <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss offline banner" className="rounded-full p-1 text-warning/70 hover:bg-warning/20 hover:text-warning">
        <X className="size-3.5"/>
      </button>
    </div>);
}
