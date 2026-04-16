"use client";

import { ReasoningStep } from "@/lib/types";
import { useState } from "react";
import {
  Brain,
  Search,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Loader2,
} from "lucide-react";

interface ReasoningPanelProps {
  steps: ReasoningStep[];
  isLoading: boolean;
}

const stepIcons: Record<string, React.ReactNode> = {
  Planning: <Brain className="h-3.5 w-3.5" />,
  Grading: <CheckCircle2 className="h-3.5 w-3.5" />,
  "Query Rewrite": <RefreshCw className="h-3.5 w-3.5" />,
  Generating: <Sparkles className="h-3.5 w-3.5" />,
};

const stepColors: Record<string, string> = {
  Planning: "text-amber-500 bg-amber-500/10",
  Grading: "text-emerald-500 bg-emerald-500/10",
  "Query Rewrite": "text-orange-500 bg-orange-500/10",
  Generating: "text-violet-500 bg-violet-500/10",
};

export function ReasoningPanel({ steps, isLoading }: ReasoningPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (steps.length === 0 && !isLoading) return null;

  return (
    <div className="rounded-xl border border-border/50 bg-muted/30 overflow-hidden transition-all duration-300">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <div className="flex items-center gap-2">
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          ) : (
            <Brain className="h-3.5 w-3.5 text-primary" />
          )}
          <span>
            {isLoading ? "Thinking..." : `${steps.length} reasoning steps`}
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
      </button>

      {/* Steps */}
      {isExpanded && (
        <div className="border-t border-border/50 px-4 py-3 space-y-2">
          {steps.map((step, index) => {
            const icon = stepIcons[step.step] || (
              <Search className="h-3.5 w-3.5" />
            );
            const color =
              stepColors[step.step] || "text-blue-500 bg-blue-500/10";

            return (
              <div
                key={index}
                className="flex items-start gap-2.5 animate-in fade-in slide-in-from-bottom-1 duration-300"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${color}`}
                >
                  {icon}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground">
                    {step.step}
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                    {step.detail}
                  </p>
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-2.5 animate-pulse">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              </div>
              <div className="h-3 w-32 rounded bg-muted-foreground/20" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
