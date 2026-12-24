"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuthStore } from "@/lib/auth";
import { useShownLocale } from "@/lib/i18n";
import { clearSessionMemory, sessionChangeAction, subscribeSessionChanges } from "@/lib/session-sync";
import { useLocaleStore } from "@/stores/locale-store";

export function Providers({ children, nonce }: { children: ReactNode; nonce?: string }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );
  const [sessionInvalidated, setSessionInvalidated] = useState(false);

  useEffect(
    () =>
      subscribeSessionChanges((event) => {
        const auth = useAuthStore.getState();
        const held = auth.user && auth.org ? { userId: auth.user.id, organizationId: auth.org.id } : null;
        const action = sessionChangeAction(event, held);
        if (action === "ignore") return;

        clearSessionMemory();
        flushSync(() => {
          // Unmount the entire identity-bound tree so component-local plaintext is destroyed
          // before navigation begins, even if the new document is slow to arrive.
          setSessionInvalidated(true);
        });
        try {
          queryClient.clear();
        } catch {
          // The forced unmount and replacement still destroy this tab's cache object.
        }
        // After a change of account the stored account is already the new one, written by the
        // tab that signed in. Clearing it here would sign that tab out on its next load.
        if (action === "sign-out") {
          try {
            auth.clear();
          } catch {
            // Persisted-storage failure must not leave the old identity-bound tree visible.
          }
        }
        // A full replacement also discards any module state that was not registered above.
        window.location.replace("/login");
      }),
    [queryClient],
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} nonce={nonce}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delay={200}>
          <LocaleDocument>
            {sessionInvalidated ? <div className="min-h-screen bg-background" /> : children}
          </LocaleDocument>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

// Pages with no translated text. Their server-rendered HTML is kept as it is.
const UNTRANSLATED = new Set(["/trust"]);

function LocaleDocument({ children }: { children: ReactNode }) {
  const locale = useLocaleStore((state) => state.locale);
  const shown = useShownLocale();
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-Hant" : "en-US";
  }, [locale]);

  // Each language is its own download. Until the first one arrives no page renders, on the
  // server or in the browser, so no text is ever drawn from a missing language and the two
  // agree during hydration. The pages showed this same blank screen while checking the session.
  if (!shown && !UNTRANSLATED.has(pathname)) {
    return <div className="min-h-screen bg-background" />;
  }

  return children;
}
