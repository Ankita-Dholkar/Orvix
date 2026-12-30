import { useState } from "react";
import { History, Check } from "lucide-react";
import { listChats } from "@/features/chat";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function ChatHistory({ disabled, active, onSelect }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [more, setMore] = useState(false);

  async function load(before) {
    setLoading(true);
    setError(false);
    if (!before) setItems([]);
    try {
      const page = await listChats(before);
      setItems(previous => before ? [...previous, ...page] : page);
      setMore(page.length === 30);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <DropdownMenu onOpenChange={open => { if (open && !loading) load(); }}>
      <DropdownMenuTrigger disabled={disabled} aria-label="Chat history"
        className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-zinc-300 hover:bg-white/10">
        <History size={16} /><span className="hidden sm:inline">History</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[65dvh] w-72 overflow-y-auto rounded-2xl border-white/10 bg-[#1d2026] p-2 text-white">
        <p className="px-2 py-2 text-xs font-medium text-zinc-400">Conversations</p>
        {items.map(item => (
          <DropdownMenuItem key={item.threadId} onClick={() => onSelect(item.threadId)}
            className="cursor-pointer rounded-xl py-2 focus:bg-white/10 focus:text-white">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{item.title}</p>
              <p className="truncate text-xs text-zinc-400">{item.agentName || "General chat"} / {new Date(item.updatedAt).toLocaleDateString()}</p>
            </div>
            {active === item.threadId && <Check size={15} />}
          </DropdownMenuItem>
        ))}
        {!items.length && !loading && !error && <p className="p-2 text-sm text-zinc-400">Your chats will appear here.</p>}
        {loading && <p className="p-2 text-sm text-zinc-400">Loading...</p>}
        {error && <p className="p-2 text-sm text-red-300">Could not load chats. Reopen to retry.</p>}
        {more && !loading && !error && <DropdownMenuItem closeOnClick={false}
          onClick={() => load(items.at(-1).updatedAt)}>Load older chats</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
