"use client";

import { Source } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Globe,
  ExternalLink,
} from "lucide-react";

interface SourceCardProps {
  source: Source;
  index: number;
}

export function SourceCard({ source, index }: SourceCardProps) {
  const isWeb = source.type === "web";

  return (
    <a
      href={source.url || "#"}
      target={isWeb ? "_blank" : undefined}
      rel={isWeb ? "noopener noreferrer" : undefined}
      className="group flex items-start gap-3 rounded-xl border border-border/50 bg-card/50 p-3 transition-all duration-200 hover:border-primary/30 hover:bg-card hover:shadow-sm"
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          isWeb
            ? "bg-blue-500/10 text-blue-500"
            : "bg-emerald-500/10 text-emerald-500"
        }`}
      >
        {isWeb ? <Globe className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Source {index + 1}
          </span>
          <Badge
            variant="secondary"
            className="h-4 px-1.5 text-[10px] font-normal"
          >
            {isWeb ? "Web" : "Internal"}
          </Badge>
        </div>
        <p className="mt-0.5 truncate text-sm font-medium text-foreground">
          {source.title}
        </p>
      </div>

      {isWeb && (
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      )}
    </a>
  );
}
