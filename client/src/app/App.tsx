import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { SessionProvider } from "../lib/session";
import { LanguageProvider } from "../lib/i18n";
import { ToastProvider } from "../components/ui";
import { SiteBackground } from "../components/SiteBackground";
import { AppRoutes } from "./router";

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SessionProvider>
          <LanguageProvider>
            <ToastProvider>
              <SiteBackground />
              <AppRoutes />
            </ToastProvider>
          </LanguageProvider>
        </SessionProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
