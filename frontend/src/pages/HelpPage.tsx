import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, RotateCcw, User } from "lucide-react";
import { PageHeader } from "../components/AppLayout";

interface BotOption {
  id: string;
  label: string;
  next: string;
}

interface BotNode {
  message: string;
  options?: BotOption[];
  link?: { to: string; label: string };
}

const MENU_OPTIONS: BotOption[] = [
  { id: "billing", label: "Billing & Paytm payments", next: "billing_menu" },
  { id: "double", label: "Money deducted twice / failed", next: "double_charge" },
  { id: "plans", label: "Plans, minutes & cancellation", next: "plans_menu" },
  { id: "audio", label: "Audio separation & exports", next: "audio_menu" },
  { id: "account", label: "Account & security", next: "account_menu" },
];

const FLOW: Record<string, BotNode> = {
  root: {
    message:
      "Hi! I’m the VoiceSplit Support Bot. Choose a topic below and I’ll walk you through the answer.",
    options: MENU_OPTIONS,
  },
  billing_menu: {
    message: "What do you need help with regarding Billing & Paytm?",
    options: [
      { id: "how_pay", label: "How do I pay with Paytm?", next: "how_pay" },
      { id: "double2", label: "Avoid double payment / idempotency", next: "double_charge" },
      { id: "invoices", label: "Where are my invoices?", next: "invoices" },
      { id: "back", label: "⬅ Back to main menu", next: "root" },
    ],
  },
  how_pay: {
    message:
      "1. Open Plan & billing and pick Monthly or Yearly.\n2. Click Review Pro/Studio and confirm.\n3. You are redirected securely to Paytm’s hosted checkout (UPI, Cards, NetBanking, Wallet).\n4. After payment, Paytm posts back to our server, which verifies the checksum and server-to-server status before activating your plan.",
    link: { to: "/billing", label: "Go to Plan & billing →" },
    options: [
      { id: "double3", label: "What if payment fails?", next: "double_charge" },
      { id: "back", label: "⬅ Back to main menu", next: "root" },
    ],
  },
  double_charge: {
    message:
      "Every checkout sends a unique Idempotency-Key and every webhook/callback is deduplicated:\n• Clicking Activate twice reuses the exact same order instead of creating a second Paytm order.\n• Duplicate callbacks return 'already_processed' without charging or extending twice.\n• Only server-verified TXN_SUCCESS activates a subscription.\nIf your bank shows a pending debit on a failed order, Paytm/your bank automatically reverses it in 5–7 business days.",
    link: { to: "/billing", label: "Check Plan & billing →" },
    options: [
      { id: "invoices2", label: "Check my invoices", next: "invoices" },
      { id: "back", label: "⬅ Back to main menu", next: "root" },
    ],
  },
  invoices: {
    message:
      "Your paid receipts appear under Plan & billing → Invoices immediately after Paytm verifies the payment.",
    link: { to: "/billing", label: "View invoices →" },
    options: [
      { id: "back", label: "⬅ Back to main menu", next: "root" },
    ],
  },
  plans_menu: {
    message: "Choose a question about plans & cancellation:",
    options: [
      { id: "cancel", label: "How do I cancel my plan?", next: "cancel_plan" },
      { id: "allowance", label: "How are audio minutes counted?", next: "allowance" },
      { id: "back", label: "⬅ Back to main menu", next: "root" },
    ],
  },
  cancel_plan: {
    message:
      "Go to Plan & billing and click 'Cancel subscription'. We do not auto-renew your card/UPI, so no future charges happen. Your remaining period stays visible there.",
    link: { to: "/billing", label: "Manage subscription →" },
    options: [{ id: "back", label: "⬅ Back to main menu", next: "root" }],
  },
  allowance: {
    message:
      "Before a job starts, its duration is reserved. When it finishes, only the actual processed seconds are finalized. If a job fails or is cancelled, the reserved minutes are released automatically.",
    options: [{ id: "back", label: "⬅ Back to main menu", next: "root" }],
  },
  audio_menu: {
    message: "What would you like to know about audio separation?",
    options: [
      { id: "modes", label: "Human voices vs Music stems", next: "modes" },
      { id: "export", label: "How do I download stems?", next: "export" },
      { id: "back", label: "⬅ Back to main menu", next: "root" },
    ],
  },
  modes: {
    message:
      "• Human voices: isolates separate speakers from podcasts, calls, or interviews.\n• Music stems: splits songs into vocals, drums, bass, and other instruments.",
    link: { to: "/upload", label: "Start a new separation →" },
    options: [{ id: "back", label: "⬅ Back to main menu", next: "root" }],
  },
  export: {
    message:
      "Open a completed job in Workspace or visit Export center to download separated stems as WAV or MP3.",
    link: { to: "/export", label: "Open Export center →" },
    options: [{ id: "back", label: "⬅ Back to main menu", next: "root" }],
  },
  account_menu: {
    message: "Choose an account topic:",
    options: [
      { id: "saved_cards", label: "Do you store my card or UPI PIN?", next: "saved_cards" },
      { id: "back", label: "⬅ Back to main menu", next: "root" },
    ],
  },
  saved_cards: {
    message:
      "No. VoiceSplit never sees or stores your card number, CVV, or UPI PIN. Payments are handled directly on Paytm’s encrypted checkout page.",
    options: [{ id: "back", label: "⬅ Back to main menu", next: "root" }],
  },
};

interface ChatMsg {
  id: string;
  sender: "bot" | "user";
  text: string;
  link?: { to: string; label: string };
}

export default function HelpPage() {
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: "m0", sender: "bot", text: FLOW.root.message },
  ]);
  const [options, setOptions] = useState<BotOption[]>(FLOW.root.options ?? []);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, options]);

  function choose(opt: BotOption) {
    const nextNode = FLOW[opt.next] ?? FLOW.root;
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, sender: "user", text: opt.label },
      {
        id: `b_${Date.now() + 1}`,
        sender: "bot",
        text: nextNode.message,
        link: nextNode.link,
      },
    ]);
    setOptions(nextNode.options ?? MENU_OPTIONS);
  }

  function reset() {
    setMessages([{ id: `r_${Date.now()}`, sender: "bot", text: FLOW.root.message }]);
    setOptions(FLOW.root.options ?? []);
  }

  return (
    <div>
      <PageHeader
        title="Help & support"
        subtitle="Quick answers from our guided support bot — pick an option below."
        action={
          <button type="button" onClick={reset} className="btn-secondary text-sm">
            <RotateCcw className="h-4 w-4" aria-hidden /> Start over
          </button>
        }
      />

      <div className="card mx-auto flex max-w-3xl flex-col overflow-hidden">
        {/* Chat header */}
        <div className="flex items-center gap-3 border-b border-ink-800 bg-[#0e1718] px-5 py-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-500/15 text-accent-300">
            <Bot className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold">VoiceSplit Support Bot</p>
            <p className="text-xs text-mist-400">Online · Instant predefined answers</p>
          </div>
        </div>

        {/* Messages */}
        <div className="max-h-[460px] space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-2.5 ${m.sender === "user" ? "justify-end" : ""}`}
            >
              {m.sender === "bot" && (
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-500/15 text-accent-300">
                  <Bot className="h-4 w-4" aria-hidden />
                </span>
              )}
              <div
                className={`max-w-[80%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.sender === "user"
                    ? "bg-[#15362e] text-[#b9f7dc]"
                    : "border border-ink-700 bg-[#142021] text-mist-100"
                }`}
              >
                {m.text}
                {m.link && (
                  <div className="mt-2">
                    <Link to={m.link.to} className="text-xs font-medium text-accent-300 hover:underline">
                      {m.link.label}
                    </Link>
                  </div>
                )}
              </div>
              {m.sender === "user" && (
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-800 text-mist-300">
                  <User className="h-4 w-4" aria-hidden />
                </span>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Quick-reply option chips */}
        <div className="border-t border-ink-800 bg-[#0e1718] p-4">
          <p className="mb-2.5 text-xs font-medium text-mist-400">Choose an option:</p>
          <div className="flex flex-wrap gap-2">
            {options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => choose(opt)}
                className="rounded-full border border-[#2f4546] bg-[#162324] px-3.5 py-2 text-xs font-medium text-mist-100 transition hover:border-accent-400 hover:bg-[#1a332d] hover:text-accent-300"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
