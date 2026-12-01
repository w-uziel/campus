import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppHeader } from "@/components/app-header";
import { MaterialExportProvider } from "@/components/material-export-provider";
import { GradePlanningProvider } from "@/components/grade-planning-provider";
import { DemoProvider } from "@/components/demo-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { ChaosLayer } from "@/components/ui/chaos-layer";
import { THEME_COLORS, THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: "School View", template: "%s · School View" },
  description: "School, without the visual noise.",
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: THEME_COLORS.sketch.dark,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" data-style="sketch" data-coolness="alive" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>
          <DemoProvider>
            <GradePlanningProvider>
              <MaterialExportProvider>
                <ChaosLayer />
                <AppHeader />
                {children}
              </MaterialExportProvider>
            </GradePlanningProvider>
          </DemoProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
