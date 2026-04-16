"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ChatMessage, SuggestionCard, ReasoningStep, Source, SSEEvent } from "@/lib/types";
import { streamMessage, checkHealth, fetchSessions, fetchHistory, deleteSession } from "@/lib/api";
import { MessageBubble } from "@/components/message-bubble";
import { ReasoningPanel } from "@/components/reasoning-panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Send,
  Plus,
  MessageSquare,
  Wifi,
  WifiOff,
  Bot,
  Paperclip,
  Home,
  Trash2,
  Clock,
  HelpCircle,
} from "lucide-react";

function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

interface SessionItem {
  session_id: string;
  title: string;
  timestamp: string;
}

const SUGGESTIONS: SuggestionCard[] = [
  {
    icon: "📋",
    title: "HR Policies",
    description: "Ask about leave, expenses, and remote work policies",
    query: "What is the leave policy for new employees?",
    color: "text-blue-500",
  },
  {
    icon: "🔧",
    title: "IT Support",
    description: "Get help with VPN, email, and password issues",
    query: "How do I set up VPN on my Mac?",
    color: "text-orange-500",
  },
  {
    icon: "💻",
    title: "Password Help",
    description: "Reset passwords and resolve account access",
    query: "I forgot my password. How do I reset it?",
    color: "text-emerald-500",
  },
  {
    icon: "🌐",
    title: "General Info",
    description: "Search the web for any other questions",
    query: "What are the current best practices for remote team management?",
    color: "text-violet-500",
  },
];

export function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => generateId());
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [activeReasoningSteps, setActiveReasoningSteps] = useState<ReasoningStep[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"chat" | "faq">("chat");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Check API health on mount
  useEffect(() => {
    checkHealth()
      .then(() => setIsOnline(true))
      .catch(() => setIsOnline(false));
  }, []);

  // Load sessions list from backend
  const loadSessions = useCallback(async () => {
    try {
      const data = await fetchSessions();
      setSessions(data.sessions || []);
    } catch {
      // API might not be available
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, activeReasoningSteps]);

  // ── New Chat ────────────────────────────────────────────────
  const handleNewChat = useCallback(() => {
    const newId = generateId();
    setSessionId(newId);
    setMessages([]);
    setActiveReasoningSteps([]);
    setActiveSessionId(null);
    setActiveView("chat");
    inputRef.current?.focus();
  }, []);

  // ── Load a past session ─────────────────────────────────────
  const handleLoadSession = useCallback(async (sid: string) => {
    try {
      setIsLoading(true);
      setActiveSessionId(sid);
      setSessionId(sid);
      setActiveReasoningSteps([]);
      setActiveView("chat");

      const data = await fetchHistory(sid);
      const loadedMessages: ChatMessage[] = (data.messages || []).map(
        (msg: { role: string; content: string; timestamp: string }, idx: number) => ({
          id: `${sid}-${idx}`,
          role: msg.role as "user" | "assistant",
          content: msg.content,
          timestamp: msg.timestamp || new Date().toISOString(),
        })
      );
      setMessages(loadedMessages);
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ── Delete session ──────────────────────────────────────────
  const handleDeleteSession = useCallback(
    async (sid: string, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await deleteSession(sid);
        setSessions((prev) => prev.filter((s) => s.session_id !== sid));
        // If we just deleted the active session, create a new chat
        if (sid === sessionId) {
          handleNewChat();
        }
      } catch {
        // Ignore errors
      }
    },
    [sessionId, handleNewChat]
  );

  // ── Send Message ────────────────────────────────────────────
  const handleSend = useCallback(
    async (text?: string) => {
      const query = text || input.trim();
      if (!query || isLoading) return;

      setInput("");
      setIsLoading(true);
      setActiveReasoningSteps([]);

      // Mark current session as active
      if (!activeSessionId) {
        setActiveSessionId(sessionId);
      }

      // Add user message
      const userMessage: ChatMessage = {
        id: generateId(),
        role: "user",
        content: query,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);

      // Prepare assistant message placeholder
      const assistantId = generateId();
      let assistantContent = "";
      let sources: Source[] = [];
      let reasoningSteps: ReasoningStep[] = [];

      try {
        await streamMessage(query, sessionId, (event: SSEEvent) => {
          switch (event.type) {
            case "reasoning": {
              const step = event.data as unknown as ReasoningStep;
              reasoningSteps = [...reasoningSteps, step];
              setActiveReasoningSteps([...reasoningSteps]);
              break;
            }
            case "source": {
              const source = event.data as unknown as Source;
              sources = [...sources, source];
              break;
            }
            case "answer": {
              const data = event.data as { content: string };
              assistantContent = data.content;
              break;
            }
            case "done": {
              const assistantMessage: ChatMessage = {
                id: assistantId,
                role: "assistant",
                content:
                  assistantContent ||
                  "I couldn't generate a response. Please try again.",
                sources,
                reasoningSteps,
                timestamp: new Date().toISOString(),
              };
              setMessages((prev) => [...prev, assistantMessage]);
              setActiveReasoningSteps([]);
              setIsLoading(false);
              // Refresh the sidebar sessions list
              loadSessions();
              break;
            }
            case "error": {
              const errData = event.data as { message: string };
              const errorMessage: ChatMessage = {
                id: assistantId,
                role: "assistant",
                content: `⚠️ Error: ${errData.message}`,
                timestamp: new Date().toISOString(),
              };
              setMessages((prev) => [...prev, errorMessage]);
              setActiveReasoningSteps([]);
              setIsLoading(false);
              break;
            }
          }
        });
      } catch {
        const errorMessage: ChatMessage = {
          id: assistantId,
          role: "assistant",
          content: `⚠️ Connection error. Please check that the backend server is running on http://localhost:8000`,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMessage]);
        setActiveReasoningSteps([]);
        setIsLoading(false);
      }
    },
    [input, isLoading, sessionId, activeSessionId, loadSessions]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-screen bg-[#f0f0f0]">
      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside className="hidden md:flex w-[280px] flex-col bg-white border-r border-border/40 rounded-l-2xl m-3 mr-0 shadow-sm">
        {/* Logo */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500">
              <Bot className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="text-base font-bold tracking-tight text-foreground">
              HelpDesk AI
            </span>
          </div>
          <Badge
            variant="secondary"
            className="bg-violet-100 text-violet-700 text-[10px] font-semibold px-2 py-0.5 rounded-full"
          >
            Pro
          </Badge>
        </div>

        {/* User */}
        <div className="mx-4 mt-1 mb-3 flex items-center gap-2.5 rounded-xl bg-muted/40 px-3 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white text-xs font-bold">
            TC
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">TechCorp User</p>
            <p className="text-[11px] text-muted-foreground truncate">
              user@techcorp.com
            </p>
          </div>
        </div>

        {/* New Chat Button */}
        <div className="px-3 mb-2">
          <button
            onClick={handleNewChat}
            className="flex w-full items-center gap-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-blue-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:shadow-md hover:shadow-violet-500/30 hover:brightness-110 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Nav: Home */}
        <nav className="px-3 space-y-0.5">
          <button
            onClick={() => { handleNewChat(); setActiveView("chat"); }}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
              activeView === "chat" && !activeSessionId
                ? "bg-muted/60 text-foreground font-medium"
                : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
            }`}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Home</span>
          </button>
          
          <button
            onClick={() => setActiveView("faq")}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
              activeView === "faq"
                ? "bg-muted/60 text-foreground font-medium"
                : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">FAQ</span>
          </button>
        </nav>

        <Separator className="my-3 mx-4" />

        {/* Recent Chats (dynamic) */}
        <div className="flex-1 overflow-hidden px-3">
          <div className="flex items-center justify-between px-2 mb-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Recent Chats
            </p>
            <Clock className="h-3 w-3 text-muted-foreground" />
          </div>

          <div className="space-y-0.5 overflow-y-auto max-h-[calc(100vh-350px)] pr-1">
            {sessions.length === 0 ? (
              <p className="px-2.5 py-4 text-xs text-muted-foreground text-center">
                No conversations yet.
                <br />
                Start chatting to see history here.
              </p>
            ) : (
              sessions.map((session) => (
                <button
                  key={session.session_id}
                  onClick={() => { handleLoadSession(session.session_id); setActiveView("chat"); }}
                  className={`group flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    activeView === "chat" && sessionId === session.session_id
                      ? "bg-violet-50 text-violet-700 font-medium"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="flex-1 truncate text-left">
                    {session.title}
                  </span>
                  <Trash2
                    className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-60 hover:!opacity-100 hover:text-rose-500 transition-all"
                    onClick={(e) =>
                      handleDeleteSession(session.session_id, e)
                    }
                  />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Bottom status */}
        <div className="mt-auto px-4 pb-4 pt-2">
          <Separator className="mb-3" />
          <div className="flex items-center gap-2 px-1">
            {isOnline !== null && (
              <Badge
                variant="secondary"
                className={`text-[10px] gap-1 w-full justify-center ${
                  isOnline
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-rose-50 text-rose-600"
                }`}
              >
                {isOnline ? (
                  <Wifi className="h-2.5 w-2.5" />
                ) : (
                  <WifiOff className="h-2.5 w-2.5" />
                )}
                {isOnline ? "API Connected" : "API Offline"}
              </Badge>
            )}
          </div>
        </div>
      </aside>

      {/* ── Main Content ────────────────────────────────────────── */}
      <main className="flex flex-1 flex-col bg-white rounded-2xl m-3 ml-2 shadow-sm overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-border/30">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-foreground">
              {activeView === "faq" 
                  ? "Frequently Asked Questions" 
                  : (activeSessionId 
                      ? sessions.find((s) => s.session_id === sessionId)?.title || "Conversation" 
                      : "New conversation")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={handleNewChat}
              title="New chat"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* ── Messages or Welcome ─────────────────────────────── */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {activeView === "faq" ? (
            /* FAQ View */
            <div className="max-w-4xl mx-auto px-6 py-8">
              <div className="flex items-center gap-3 mb-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 shadow-md">
                  <HelpCircle className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-foreground">Frequently Asked Questions</h1>
                  <p className="text-sm text-muted-foreground">Top 10 commonly asked IT and HR questions at TechCorp</p>
                </div>
              </div>

              <div className="space-y-4">
                {[
                  { q: "How do I connect to the corporate Wi-Fi?", a: "Connect to 'TechCorp-Secure' using your corporate email address and AD password. If it fails, forget the network and try again." },
                  { q: "What is our PTO policy?", a: "Employees with 0-2 years tenure get 15 days of PTO, 10 sick days, and 3 personal days per year. Submit requests via Workday at least 5 days in advance." },
                  { q: "How do I reset my password?", a: "Go to the self-service password reset portal (password.techcorp.com). You must have Microsoft Authenticator set up for MFA to complete the reset." },
                  { q: "What is the policy for remote work equipment?", a: "Remote employees receive a laptop, monitor, keyboard, mouse, and headset. You also get a one-time $500 home office stipend and $75/month for internet." },
                  { q: "How do I add a network printer?", a: "On Windows, open Settings → Printers & Scanners → Add. Enter \\\\print-server\\FLOOR-PRINTER-XX. On Mac, use System Preferences and connect via IP." },
                  { q: "When are performance reviews?", a: "Annual reviews happen in January. Calibration takes place mid-January, with finalizing and compensation adjustments going into effect on March 1st." },
                  { q: "How do I request new software?", a: "First, check the Software Center (Win) or Self Service (Mac). If it's not there, submit a request via ServiceNow with business justification." },
                  { q: "What are the rules for travel expenses?", a: "Book 14 days in advance via Concur. Meal limits: Breakfast $20, Lunch $30, Dinner $60. Alcohol is not reimbursable. Submit expenses within 14 days." },
                  { q: "How do I enroll my phone in MDM?", a: "Download the Microsoft Intune Company Portal app. Sign in with your corporate credentials and follow the prompts to install the management profile." },
                  { q: "Where can I find the holidays we observe?", a: "TechCorp observes 10 statutory holidays. The full calendar is available on the HR SharePoint portal under 'Company Holidays'." }
                ].map((faq, i) => (
                  <div key={i} className="rounded-xl border border-border/50 bg-card p-5 transition-all hover:border-primary/20 hover:shadow-sm">
                    <h3 className="font-semibold text-foreground mb-2 flex gap-2">
                       <span className="text-violet-500 font-bold">Q:</span> {faq.q}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed flex gap-2">
                       <span className="text-blue-500 font-bold">A:</span> {faq.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : !hasMessages ? (
            /* Welcome Screen */
            <div className="flex flex-col items-center justify-center h-full px-6 max-w-2xl mx-auto">
              {/* Logo */}
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 shadow-lg shadow-violet-500/25 mb-5">
                <Bot className="h-7 w-7 text-white" />
              </div>

              <h1 className="text-2xl font-bold text-foreground mb-2">
                Welcome to HelpDesk AI
              </h1>
              <p className="text-sm text-muted-foreground text-center mb-8 max-w-md">
                Your personal IT helpdesk assistant. Ask about company policies,
                troubleshoot IT issues, or search the web for answers.
              </p>

              {/* Suggestion Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 w-full max-w-2xl mb-8">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion.title}
                    onClick={() => handleSend(suggestion.query)}
                    className="flex flex-col items-start gap-2 rounded-xl border border-border/50 bg-card p-4 text-left transition-all duration-200 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 hover:-translate-y-0.5 group"
                  >
                    <span className="text-2xl">{suggestion.icon}</span>
                    <span
                      className={`text-sm font-semibold ${suggestion.color}`}
                    >
                      {suggestion.title}
                    </span>
                    <span className="text-xs text-muted-foreground leading-snug">
                      {suggestion.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Messages */
            <div className="max-w-3xl mx-auto px-6 py-6 space-y-6">
              {messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
              {/* Active reasoning while loading */}
              {isLoading && activeReasoningSteps.length > 0 && (
                <div className="flex gap-3">
                  <div className="h-8 w-8 shrink-0" />
                  <div className="max-w-[75%]">
                    <ReasoningPanel
                      steps={activeReasoningSteps}
                      isLoading={true}
                    />
                  </div>
                </div>
              )}
              {/* Typing indicator */}
              {isLoading && activeReasoningSteps.length === 0 && (
                <div className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-500">
                    <Bot className="h-4 w-4 text-white" />
                  </div>
                  <div className="rounded-2xl rounded-bl-md bg-muted/60 px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="h-1.5 w-1.5 rounded-full bg-foreground/40 animate-bounce"
                        style={{ animationDelay: "0ms" }}
                      />
                      <div
                        className="h-1.5 w-1.5 rounded-full bg-foreground/40 animate-bounce"
                        style={{ animationDelay: "150ms" }}
                      />
                      <div
                        className="h-1.5 w-1.5 rounded-full bg-foreground/40 animate-bounce"
                        style={{ animationDelay: "300ms" }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Input Area ──────────────────────────────────────── */}
        <div className="border-t border-border/30 bg-white px-6 py-4">
          {!hasMessages && activeView !== "faq" && (
            <div className="flex items-center justify-center gap-1.5 mb-3">
              <span className="text-xs text-muted-foreground">
                Powered by
              </span>
              <span className="text-xs font-semibold text-foreground">
                Qwen 2.5 via Ollama
              </span>
            </div>
          )}
          <div className="max-w-3xl mx-auto">
            <div className="relative flex items-center rounded-2xl border border-border/50 bg-muted/20 shadow-sm focus-within:border-primary/40 focus-within:shadow-md focus-within:shadow-primary/5 transition-all duration-200">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="How can HelpDesk AI help you today?"
                className="flex-1 bg-transparent px-5 py-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                disabled={isLoading}
              />
              <div className="flex items-center gap-1 pr-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  className="h-8 w-8 p-0 rounded-xl bg-primary hover:bg-primary/90"
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isLoading}
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Ask about HR policies, IT troubleshooting, or search the web
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
