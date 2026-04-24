"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
    this.setState({ errorInfo });
    this.props.onError?.(error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div style={{
          padding: 40,
          textAlign: "center",
          background: "rgba(239, 68, 68, 0.1)",
          borderRadius: 12,
          margin: 20,
          border: "1px solid rgba(239, 68, 68, 0.3)",
        }}>
          <h2 style={{ color: "#f87171", marginBottom: 16 }}>Đã xảy ra lỗi</h2>
          <p style={{ color: "#d1d5db", marginBottom: 20 }}>
            {this.state.error?.message || "Có lỗi không mong muốn xảy ra"}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null, errorInfo: null })}
            style={{
              padding: "10px 20px",
              background: "#4f46e5",
              color: "white",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            Thử lại
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// Simple hook for functional components
export function useErrorHandler() {
  const [error, setError] = React.useState<Error | null>(null);

  React.useEffect(() => {
    if (error) {
      console.error("Caught error:", error);
    }
  }, [error]);

  return (err: Error) => setError(err);
}

// Loading spinner component
export function LoadingSpinner({ size = 24, color = "#6366f1" }: { size?: number; color?: string }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        border: `2px solid ${color}20`,
        borderTopColor: color,
        borderRadius: "50%",
        animation: "spin 1s linear infinite",
      }}
    />
  );
}

// Skeleton loader for cards
export function CardSkeleton() {
  return (
    <div style={{
      background: "rgba(255,255,255,0.03)",
      borderRadius: 12,
      padding: 20,
      animation: "pulse 2s ease-in-out infinite",
    }}>
      <div style={{ height: 20, background: "rgba(255,255,255,0.1)", borderRadius: 4, marginBottom: 12, width: "60%" }} />
      <div style={{ height: 14, background: "rgba(255,255,255,0.05)", borderRadius: 4, marginBottom: 8, width: "100%" }} />
      <div style={{ height: 14, background: "rgba(255,255,255,0.05)", borderRadius: 4, width: "80%" }} />
    </div>
  );
}

// Add global styles for animations
if (typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = `
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
  `;
  document.head.appendChild(style);
}