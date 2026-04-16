"use client";

import { ChatMessage } from "@/lib/types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { SourceCard } from "@/components/source-card";
import { ReasoningPanel } from "@/components/reasoning-panel";
import { Bot, User } from "lucide-react";

interface MessageBubbleProps {
  message: ChatMessage;
  isLoading?: boolean;
}

export function MessageBubble({ message, isLoading = false }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex gap-3 ${
        isUser ? "flex-row-reverse" : "flex-row"
      } animate-in fade-in slide-in-from-bottom-2 duration-300`}
    >
      {/* Avatar */}
      <Avatar className={`h-8 w-8 shrink-0 ${isUser ? "" : "mt-0.5"}`}>
        <AvatarFallback
          className={`text-xs ${
            isUser
              ? "bg-primary text-primary-foreground"
              : "bg-gradient-to-br from-violet-500 to-blue-500 text-white"
          }`}
        >
          {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>

      {/* Content */}
      <div
        className={`flex max-w-[75%] flex-col gap-2 ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        {/* Message Bubble */}
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-primary text-primary-foreground rounded-br-md"
              : "bg-muted/60 text-foreground rounded-bl-md"
          }`}
        >
          {/* Render markdown-like formatting */}
          <div className="whitespace-pre-wrap">
            {message.content.split("\n").map((line, i) => {
              // Bold text
              const formatted = line.replace(
                /\*\*(.*?)\*\*/g,
                '<strong>$1</strong>'
              );
              // Bullet points
              if (line.startsWith("- ") || line.startsWith("• ")) {
                return (
                  <div key={i} className="flex gap-1.5 ml-1">
                    <span className="text-muted-foreground">•</span>
                    <span
                      dangerouslySetInnerHTML={{
                        __html: formatted.replace(/^[-•]\s*/, ""),
                      }}
                    />
                  </div>
                );
              }
              // Numbered lists
              if (/^\d+\.\s/.test(line)) {
                return (
                  <div key={i} className="flex gap-1.5 ml-1">
                    <span className="text-muted-foreground font-medium">
                      {line.match(/^(\d+\.)/)?.[1]}
                    </span>
                    <span
                      dangerouslySetInnerHTML={{
                        __html: formatted.replace(/^\d+\.\s*/, ""),
                      }}
                    />
                  </div>
                );
              }
              return (
                <span
                  key={i}
                  dangerouslySetInnerHTML={{ __html: formatted }}
                  className={i > 0 ? "block mt-1" : ""}
                />
              );
            })}
          </div>
        </div>

        {/* Reasoning Steps (assistant only) */}
        {!isUser && message.reasoningSteps && message.reasoningSteps.length > 0 && (
          <ReasoningPanel steps={message.reasoningSteps} isLoading={false} />
        )}

        {/* Sources (assistant only) */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="w-full space-y-1.5">
            <p className="text-[11px] font-medium text-muted-foreground ml-1">
              Sources
            </p>
            <div className="grid gap-1.5">
              {message.sources.map((source, idx) => (
                <SourceCard key={idx} source={source} index={idx} />
              ))}
            </div>
          </div>
        )}

        {/* Loading indicator */}
        {isLoading && !isUser && (
          <div className="flex items-center gap-1.5 px-1">
            <div className="h-1.5 w-1.5 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="h-1.5 w-1.5 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="h-1.5 w-1.5 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
        )}
      </div>
    </div>
  );
}
