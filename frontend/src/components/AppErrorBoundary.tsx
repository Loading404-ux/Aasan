"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Something went wrong." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-ivory p-6">
          <div className="max-w-md w-full rounded-xl border border-rani/30 bg-card p-6 shadow-sm space-y-3 text-center">
            <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-rani/10 text-rani">
              <AlertTriangle className="size-5" />
            </div>
            <h2 className="text-base font-bold text-ink">Unexpected error</h2>
            <p className="text-xs text-muted-foreground">{this.state.message}</p>
            <Button
              type="button"
              onClick={() => this.setState({ hasError: false, message: "" })}
              className="aasan-press"
            >
              <RotateCcw className="size-3.5" />
              Try again
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
