"use client";

import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { FeedbackProvider } from "@/components/feedback/FeedbackProvider";
import { ConfirmProvider } from "@/components/overlay/ConfirmProvider";
import { ContextMenuProvider } from "@/components/overlay/ContextMenu";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <FeedbackProvider>
        <ConfirmProvider>
          <ContextMenuProvider>{children}</ContextMenuProvider>
        </ConfirmProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}
