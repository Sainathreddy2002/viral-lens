"use client";

import Link from "next/link";
import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  askQuestion,
  getConversation,
  listConversations,
  listDocuments,
  updateConversationDocuments,
  type Citation,
  type Conversation,
  type Document,
  type Message,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";

function IconChats({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6A2.5 2.5 0 0 1 16.5 15H12l-3.5 3.5V15H7.5A2.5 2.5 0 0 1 5 12.5v-6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconDocs({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7 3.75h6.5L17.5 8v12.25H7V3.75Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M13.25 3.75V8H17.5M9.5 12h5M9.5 15.5h5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconNew({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconSidebar({
  className = "h-4 w-4",
  collapsed = false,
}: {
  className?: string;
  collapsed?: boolean;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.75" y="4.75" width="16.5" height="14.5" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9.5 5v14" stroke="currentColor" strokeWidth="1.8" />
      <path
        d={collapsed ? "M13 9.5 15.5 12 13 14.5" : "M15.5 9.5 13 12l2.5 2.5"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSend({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 12h12M13 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconLogout({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M10 5H7.5A2.5 2.5 0 0 0 5 7.5v9A2.5 2.5 0 0 0 7.5 19H10M14 8l4 4-4 4M18 12H10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconClose({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconSpinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" opacity="0.25" />
      <path d="M20 12a8 8 0 0 0-8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IconUpload({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 16V5M12 5 8.5 8.5M12 5l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 16.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HeaderIconButton({
  label,
  title,
  active,
  onClick,
  children,
  badge,
  href,
}: {
  label: string;
  title: string;
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  badge?: number;
  href?: string;
}) {
  const className = `inline-flex items-center gap-2 rounded-xl border px-2.5 py-2 text-sm transition sm:px-3 ${
    active
      ? "border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]"
      : "border-[var(--line)] text-[var(--ink)] hover:bg-[var(--hover)]"
  }`;

  const content = (
    <>
      <span className="relative inline-flex">
        {children}
        {typeof badge === "number" && badge > 0 ? (
          <span className="absolute -top-2 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-[var(--on-accent)]">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </span>
      <span className="hidden sm:inline">{label}</span>
    </>
  );

  if (href) {
    return (
      <Link href={href} title={title} aria-label={title} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      className={className}
    >
      {content}
    </button>
  );
}

export default function AppPage() {
  const { user, token, loading, logout } = useAuth();
  const router = useRouter();
  const threadRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const chatsWidthRef = useRef(240);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [contextInitialized, setContextInitialized] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [chatsCollapsed, setChatsCollapsed] = useState(false);
  const [mobileChatsOpen, setMobileChatsOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [chatsWidth, setChatsWidth] = useState(240);
  const [resizing, setResizing] = useState(false);

  const CHAT_RAIL = 56;
  const CHAT_MIN = 180;
  const CHAT_MAX = 420;

  const readyDocs = useMemo(
    () => documents.filter((doc) => doc.status === "ready"),
    [documents],
  );

  const selectedReadyIds = useMemo(
    () => selectedDocIds.filter((id) => readyDocs.some((doc) => doc.id === id)),
    [selectedDocIds, readyDocs],
  );

  const activeTitle = useMemo(() => {
    if (!conversationId) return "New chat";
    return conversations.find((c) => c.id === conversationId)?.title ?? "Conversation";
  }, [conversationId, conversations]);

  const refreshDocuments = useCallback(async () => {
    if (!token) return;
    const { documents } = await listDocuments(token);
    setDocuments(documents);
  }, [token]);

  const refreshConversations = useCallback(async () => {
    if (!token) return;
    const { conversations } = await listConversations(token);
    setConversations(conversations);
  }, [token]);

  useEffect(() => {
    const savedChats = Number(window.localStorage.getItem("virallens_chats_width"));
    if (savedChats >= CHAT_MIN && savedChats <= CHAT_MAX) {
      setChatsWidth(savedChats);
      chatsWidthRef.current = savedChats;
    }
  }, []);

  useEffect(() => {
    chatsWidthRef.current = chatsWidth;
  }, [chatsWidth]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      setIsDesktop(mq.matches);
      setChatsCollapsed(false);
      if (mq.matches) setMobileChatsOpen(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/");
  }, [loading, user, router]);

  useEffect(() => {
    if (!token) return;
    void Promise.all([refreshDocuments(), refreshConversations()]).catch((err) =>
      setError(err instanceof Error ? err.message : "Failed to load"),
    );
  }, [token, refreshDocuments, refreshConversations]);

  useEffect(() => {
    if (!token) return;
    if (!documents.some((doc) => doc.status === "processing")) return;
    const timer = window.setInterval(() => {
      void refreshDocuments();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [documents, token, refreshDocuments]);

  // New chat defaults to all ready docs once; existing chat uses saved ids.
  useEffect(() => {
    if (conversationId || contextInitialized) return;
    if (!readyDocs.length) return;
    setSelectedDocIds(readyDocs.map((doc) => doc.id));
    setContextInitialized(true);
  }, [conversationId, contextInitialized, readyDocs]);

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [question]);

  useEffect(() => {
    if (!pickerOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (!pickerRef.current?.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    }
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [pickerOpen]);

  useEffect(() => {
    if (!resizing) return;
    const previousCursor = document.body.style.cursor;
    const previousSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    function onMove(event: MouseEvent) {
      const next = Math.min(CHAT_MAX, Math.max(CHAT_RAIL, event.clientX));
      if (next < 140) {
        setChatsCollapsed(true);
        return;
      }
      setChatsCollapsed(false);
      setChatsWidth(Math.min(CHAT_MAX, Math.max(CHAT_MIN, next)));
    }

    function onUp() {
      setResizing(false);
      window.localStorage.setItem("virallens_chats_width", String(chatsWidthRef.current));
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousSelect;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [resizing]);

  useEffect(() => {
    if (!documents.length) return;
    setSelectedDocIds((prev) =>
      prev.filter((id) => documents.some((doc) => doc.id === id)),
    );
  }, [documents]);

  async function persistContext(nextIds: string[]) {
    if (!token || !conversationId) return;
    try {
      await updateConversationDocuments(token, conversationId, nextIds);
      await refreshConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save chat context");
    }
  }

  function toggleDoc(id: string) {
    setSelectedDocIds((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      void persistContext(next);
      return next;
    });
  }

  function selectAllReady() {
    const next = readyDocs.map((doc) => doc.id);
    setSelectedDocIds(next);
    void persistContext(next);
  }

  function clearSelection() {
    setSelectedDocIds([]);
    void persistContext([]);
  }

  async function openConversation(id: string) {
    if (!token) return;
    setError(null);
    setPickerOpen(false);
    try {
      const [data, docsResult] = await Promise.all([
        getConversation(token, id),
        listDocuments(token),
      ]);
      setDocuments(docsResult.documents);
      setConversationId(data.conversation.id);
      setMessages(data.messages);
      const saved = data.conversation.documentIds ?? [];
      const ready = docsResult.documents.filter((doc) => doc.status === "ready");
      const valid = saved.filter((docId) => ready.some((doc) => doc.id === docId));
      // Empty saved context on older chats → default to all ready docs
      setSelectedDocIds(valid.length || saved.length ? valid : ready.map((doc) => doc.id));
      setContextInitialized(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open chat");
    }
  }

  function startNewChat() {
    setConversationId(null);
    setMessages([]);
    setError(null);
    setPickerOpen(false);
    setSelectedDocIds(readyDocs.map((doc) => doc.id));
    setContextInitialized(Boolean(readyDocs.length));
    setMobileChatsOpen(false);
    textareaRef.current?.focus();
  }

  async function submitQuestion() {
    if (!token || !question.trim() || busy) return;
    if (!readyDocs.length) {
      setError("Upload a document before asking questions.");
      return;
    }
    if (!selectedReadyIds.length) {
      setError("Select at least one document for this chat’s context.");
      setPickerOpen(true);
      return;
    }

    setBusy(true);
    setError(null);
    setPickerOpen(false);
    const asked = question.trim();
    setQuestion("");
    setMessages((current) => [
      ...current,
      { id: `tmp-${Date.now()}`, role: "user", content: asked },
    ]);

    try {
      const result = await askQuestion(
        token,
        asked,
        conversationId,
        selectedReadyIds,
      );
      setConversationId(result.conversationId);
      setSelectedDocIds(result.documentIds);
      setMessages((current) => {
        const withoutTemp = current.filter((msg) => !msg.id.startsWith("tmp-"));
        return [...withoutTemp, result.userMessage, result.assistantMessage];
      });
      await refreshConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat failed");
      setMessages((current) => current.filter((msg) => !msg.id.startsWith("tmp-")));
      setQuestion(asked);
    } finally {
      setBusy(false);
      textareaRef.current?.focus();
    }
  }

  function onAsk(event: FormEvent) {
    event.preventDefault();
    void submitQuestion();
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitQuestion();
    }
  }

  if (loading || !user || !token) {
    return (
      <main className="flex min-h-screen items-center justify-center text-[var(--muted)]">
        Loading…
      </main>
    );
  }

  const chatRail = (
    <div className="flex h-full flex-col items-center gap-2 px-2 py-3">
      <button
        type="button"
        title="Expand chat history"
        aria-label="Expand chat history"
        onClick={() => {
          if (isDesktop) setChatsCollapsed(false);
          else setMobileChatsOpen(true);
        }}
        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink)] transition hover:bg-[var(--hover)]"
      >
        <IconSidebar collapsed />
      </button>
      <button
        type="button"
        title="New chat"
        aria-label="New chat"
        onClick={startNewChat}
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--ink)] text-[var(--on-ink)] transition hover:opacity-90"
      >
        <IconNew />
      </button>
      <button
        type="button"
        title="Chat history"
        aria-label="Open chat history"
        onClick={() => {
          if (isDesktop) setChatsCollapsed(false);
          else setMobileChatsOpen(true);
        }}
        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--hover)] hover:text-[var(--ink)]"
      >
        <IconChats />
      </button>
    </div>
  );

  const chatList = (
    <>
      <div className="px-3 pb-3 pt-4">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--accent)] uppercase">
          ViralLens
        </p>
        <button
          type="button"
          onClick={startNewChat}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-3 py-2 text-sm font-medium text-[var(--on-ink)] transition hover:opacity-90"
        >
          <IconNew className="h-4 w-4" />
          New chat
        </button>
      </div>
      <div className="px-3 pb-2 text-[11px] font-medium tracking-wide text-[var(--muted)] uppercase">
        Recents
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {conversations.map((conversation) => (
          <button
            key={conversation.id}
            type="button"
            onClick={() => {
              void openConversation(conversation.id);
              setMobileChatsOpen(false);
            }}
            className={`w-full rounded-xl border px-2.5 py-2 text-left text-[13px] transition ${
              conversationId === conversation.id
                ? "border-[var(--accent)]/25 bg-[var(--accent-soft)] font-semibold text-[var(--accent)] shadow-sm ring-1 ring-[var(--accent)]/20"
                : "border-transparent text-[var(--ink)]/80 hover:bg-[var(--hover)]"
            }`}
          >
            <span className="line-clamp-2 leading-snug">{conversation.title}</span>
            <span className="mt-1 block text-[11px] font-normal text-[var(--muted)]">
              {(conversation.documentIds?.length ?? 0) > 0
                ? `${conversation.documentIds.length} file${conversation.documentIds.length === 1 ? "" : "s"}`
                : "All files"}
            </span>
          </button>
        ))}
        {conversations.length === 0 ? (
          <p className="px-2 py-2 text-sm text-[var(--muted)]">No chats yet</p>
        ) : null}
      </nav>
      <div className="border-t border-[var(--line)] p-3">
        <div className="truncate px-1 text-xs text-[var(--muted)]">{user.email}</div>
        <button
          type="button"
          onClick={logout}
          className="mt-2 inline-flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
        >
          <IconLogout />
          Log out
        </button>
      </div>
    </>
  );

  return (
    <main className="relative flex h-screen overflow-hidden bg-[var(--paper)]">
      <aside
        style={{ width: chatsCollapsed ? CHAT_RAIL : chatsWidth }}
        className={`relative hidden shrink-0 flex-col border-r border-[var(--line)] bg-[var(--sidebar)] lg:flex ${
          resizing ? "" : "transition-[width] duration-150 ease-out"
        }`}
      >
        {chatsCollapsed ? chatRail : chatList}
        <button
          type="button"
          title={chatsCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={chatsCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => {
            if (chatsCollapsed) {
              setChatsCollapsed(false);
              setChatsWidth((width) =>
                width < CHAT_MIN ? 240 : Math.min(CHAT_MAX, Math.max(CHAT_MIN, width)),
              );
            } else {
              setChatsCollapsed(true);
            }
          }}
          className="absolute top-5 -right-3 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--panel)] text-[var(--muted)] shadow-sm transition hover:text-[var(--ink)]"
        >
          <IconSidebar className="h-3.5 w-3.5" collapsed={chatsCollapsed} />
        </button>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize chat sidebar"
          title="Drag to resize"
          onMouseDown={(event) => {
            event.preventDefault();
            setResizing(true);
          }}
          className={`absolute inset-y-0 -right-1 z-20 w-2 cursor-col-resize ${
            resizing ? "bg-[var(--accent)]/25" : "hover:bg-[var(--accent)]/15"
          }`}
        />
      </aside>

      <aside className="relative flex w-14 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--sidebar)] lg:hidden">
        {chatRail}
      </aside>

      {!isDesktop && mobileChatsOpen ? (
        <div className="absolute inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close chat history"
            className="absolute inset-0 bg-[var(--overlay)]"
            onClick={() => setMobileChatsOpen(false)}
          />
          <aside className="absolute inset-y-0 left-14 flex w-[min(80vw,280px)] flex-col border-r border-[var(--line)] bg-[var(--sidebar)] shadow-xl">
            <div className="flex items-center justify-between px-3 pt-3">
              <p className="text-sm font-medium">Chat history</p>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-[var(--muted)]"
                onClick={() => setMobileChatsOpen(false)}
              >
                <IconClose className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
            {chatList}
          </aside>
        </div>
      ) : null}

      <section className="relative flex min-w-0 flex-1 flex-col bg-[var(--panel)]">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-3 py-3 sm:px-5 lg:px-8">
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-medium">{activeTitle}</h1>
            <p className="truncate text-xs text-[var(--muted)]">
              {selectedReadyIds.length
                ? `Using ${selectedReadyIds.length} document${selectedReadyIds.length === 1 ? "" : "s"} for this chat`
                : readyDocs.length
                  ? "No documents selected for this chat"
                  : "Upload a document to start"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <HeaderIconButton
              label="Documents"
              title="Manage all documents"
              href="/app/documents"
              badge={documents.length}
            >
              <IconDocs />
            </HeaderIconButton>
            <ThemeToggle />
          </div>
        </header>

        <div aria-live="polite" className="space-y-2 px-3 pt-3 sm:px-5 lg:px-8">
          {error ? (
            <p role="alert" className="rounded-xl bg-[var(--danger-soft)] px-4 py-2.5 text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : null}
        </div>

        <div ref={threadRef} className="scroll-fade flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-3 pb-44 pt-6 sm:px-5 lg:px-8">
            {messages.length === 0 && !busy ? (
              <div className="my-auto flex flex-col items-center px-4 pb-16 text-center">
                {!readyDocs.length ? (
                  <>
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <IconUpload className="h-7 w-7" />
                    </div>
                    <p className="display mt-5 text-3xl text-[var(--ink)] sm:text-4xl">
                      Add a document to start chatting
                    </p>
                    <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[var(--muted)]">
                      Manage files on the Documents page, then choose which ones this chat should use.
                    </p>
                    <Link
                      href="/app/documents"
                      className="mt-7 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--on-accent)]"
                    >
                      <IconDocs />
                      Open documents
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="display text-4xl text-[var(--ink)] md:text-5xl">
                      Chat with your documents
                    </p>
                    <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[var(--muted)]">
                      Each chat keeps its own document context. Pick files below the composer anytime.
                    </p>
                    <div className="mt-8 flex flex-wrap justify-center gap-2">
                      {[
                        "What are the key points?",
                        "Summarize the main risks",
                        "What should I decide next?",
                      ].map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => {
                            setQuestion(prompt);
                            textareaRef.current?.focus();
                          }}
                          className="rounded-full border border-[var(--line)] bg-[var(--panel)] px-4 py-2 text-sm text-[var(--ink)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-8">
                {messages.map((message) => (
                  <article key={message.id} className="msg-enter">
                    {message.role === "user" ? (
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-[var(--user-bubble)] px-4 py-3 text-[15px] leading-relaxed">
                          <p className="whitespace-pre-wrap">{message.content}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-3">
                        <div
                          aria-hidden
                          className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--on-accent)]"
                        >
                          VL
                        </div>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <p className="mb-1 text-xs font-medium text-[var(--muted)]">ViralLens</p>
                          <div className="whitespace-pre-wrap text-[15px] leading-7 text-[var(--ink)]">
                            {message.content}
                          </div>
                          {message.citations?.length ? (
                            <Citations citations={message.citations} />
                          ) : null}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
                {busy ? (
                  <div className="msg-enter flex gap-3">
                    <div
                      aria-hidden
                      className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--on-accent)]"
                    >
                      VL
                    </div>
                    <div className="pt-2">
                      <p className="mb-2 text-xs font-medium text-[var(--muted)]">ViralLens</p>
                      <div className="flex gap-1.5">
                        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
                        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
                        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--panel)] via-[var(--panel)] to-transparent pt-10">
          <form
            onSubmit={onAsk}
            className="pointer-events-auto mx-auto w-full max-w-5xl px-3 pb-4 sm:px-5 lg:px-8"
          >
            <div className="composer-shadow relative rounded-[28px] bg-[var(--panel)] p-3">
              {pickerOpen ? (
                <div
                  ref={pickerRef}
                  className="absolute bottom-[calc(100%+10px)] left-0 z-30 w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--composer-bg)] p-3 shadow-[var(--shadow)]"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[var(--ink)]">
                      Documents for this chat
                    </p>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(false)}
                      className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--ink)]"
                      title="Close"
                    >
                      <IconClose className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mb-3 text-xs text-[var(--muted)]">
                    Selection is saved with this conversation.
                  </p>
                  {readyDocs.length ? (
                    <ul className="max-h-56 space-y-1 overflow-y-auto">
                      {readyDocs.map((doc) => (
                        <li key={doc.id}>
                          <label className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-[var(--ink)] hover:bg-[var(--hover)]">
                            <input
                              type="checkbox"
                              className="accent-[var(--accent)]"
                              checked={selectedDocIds.includes(doc.id)}
                              onChange={() => toggleDoc(doc.id)}
                            />
                            <span className="min-w-0 flex-1 truncate text-sm">{doc.title}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3 py-4 text-sm text-[var(--muted)]">
                      No ready documents yet.
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
                    <button
                      type="button"
                      onClick={selectAllReady}
                      className="rounded-full border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-xs text-[var(--ink)] hover:bg-[var(--hover)]"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="rounded-full border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-xs text-[var(--ink)] hover:bg-[var(--hover)]"
                    >
                      Clear
                    </button>
                    <Link
                      href="/app/documents"
                      className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--on-accent)] hover:brightness-95"
                    >
                      <IconDocs className="h-3.5 w-3.5" />
                      Manage files
                    </Link>
                  </div>
                </div>
              ) : null}

              {!readyDocs.length ? (
                <div className="rounded-2xl bg-[var(--composer-bg)] p-4">
                  <p className="text-sm font-medium">Upload documents to unlock chat</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    Files are managed on a separate page, then attached per chat.
                  </p>
                  <Link
                    href="/app/documents"
                    className="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)]"
                  >
                    <IconUpload />
                    Go to Documents
                  </Link>
                </div>
              ) : (
                <>
                  <textarea
                    ref={textareaRef}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={onComposerKeyDown}
                    rows={1}
                    placeholder="Ask a question about the selected documents…"
                    disabled={busy}
                    className="max-h-[180px] min-h-[28px] w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-relaxed outline-none disabled:opacity-60"
                  />
                  <div className="mt-2 flex items-center justify-between gap-3 px-1">
                    <button
                      type="button"
                      onClick={() => setPickerOpen((open) => !open)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                        selectedReadyIds.length
                          ? "border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--line)] text-[var(--muted)]"
                      }`}
                      title="Choose documents for this chat"
                    >
                      <IconDocs className="h-3.5 w-3.5" />
                      {selectedReadyIds.length
                        ? `${selectedReadyIds.length} file${selectedReadyIds.length === 1 ? "" : "s"}`
                        : "Select files"}
                    </button>
                    <div className="flex items-center gap-3">
                      <p className="hidden text-xs text-[var(--muted)] sm:block">
                        Enter to send
                      </p>
                      <button
                        type="submit"
                        disabled={busy || !question.trim() || !selectedReadyIds.length}
                        className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)] transition hover:brightness-95 disabled:opacity-40"
                      >
                        {busy ? <IconSpinner /> : <IconSend />}
                        {busy ? "Thinking…" : "Send"}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}

function Citations({ citations }: { citations: Citation[] }) {
  return (
    <div className="mt-4 space-y-2 border-t border-[var(--line)] pt-4">
      <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
        Sources
      </p>
      {citations.map((citation, index) => (
        <details
          key={citation.chunkId}
          className="rounded-xl border border-[var(--line)] bg-[var(--sidebar)] px-3 py-2 text-xs"
        >
          <summary className="cursor-pointer font-medium text-[var(--ink)]">
            [{index + 1}] {citation.documentTitle}
            <span className="text-[var(--muted)]">
              {" "}
              · chunk {citation.chunkIndex + 1} · {citation.score.toFixed(2)}
            </span>
          </summary>
          <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[var(--muted)]">
            {citation.excerpt}
          </p>
        </details>
      ))}
    </div>
  );
}
