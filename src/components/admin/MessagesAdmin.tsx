"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ContactMessage = {
  id: string;
  created_at: string;
  nom: string;
  email: string;
  message: string;
  lu: boolean;
};

const PAGE_SIZE = 50;

export function useMessagesAdmin(enabled: boolean) {
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [unread, setUnread] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);

  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve();
    const currentRequest = ++requestId.current;
    return fetch(`/api/admin/messages?offset=${offset}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Lecture des messages impossible.");
        return data;
      })
      .then((data) => {
        if (currentRequest !== requestId.current) return;
        setMessages(data.messages);
        setUnread(data.unread);
        setTotal(data.total);
        setError("");
      })
      .catch((e: unknown) => {
        if (currentRequest === requestId.current) setError(e instanceof Error ? e.message : "Lecture des messages impossible.");
      });
  }, [enabled, offset]);

  useEffect(() => {
    if (!enabled) return;
    const requests = requestId;
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 60_000);
    return () => {
      window.clearInterval(timer);
      requests.current++;
    };
  }, [enabled, refresh]);

  async function act(id: string, method: "PATCH" | "DELETE") {
    if (method === "DELETE" && !window.confirm("Supprimer définitivement ce message ?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/messages", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Action impossible.");
      if (method === "DELETE" && messages?.length === 1 && offset > 0) setOffset(Math.max(0, offset - PAGE_SIZE));
      else await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  return { messages, unread, total, offset, setOffset, error, busy, refresh, act };
}

export default function MessagesAdmin({ inbox }: { inbox: ReturnType<typeof useMessagesAdmin> }) {
  const { messages, unread, total, offset, setOffset, error, busy, refresh, act } = inbox;
  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#1F2C3F]">Messages reçus</h2>
        <button type="button" onClick={() => void refresh()} className="text-sm text-[#A1532D] underline">Actualiser</button>
      </div>
      {unread !== null && <p className="text-sm text-stone-600">{total} message(s), dont {unread} non lu(s).</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!messages && !error && <p>Chargement…</p>}
      {messages?.length === 0 && <p className="text-stone-600">Aucun message sur cette page.</p>}
      {messages?.map((message) => (
        <article key={message.id} className={`rounded-xl border p-4 space-y-3 ${message.lu ? "border-stone-200" : "border-blue-200 bg-blue-50/50"}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-[#1F2C3F] break-words">{message.nom} {!message.lu && <span className="text-xs text-blue-700">(non lu)</span>}</h3>
              <a className="text-sm text-[#A1532D] break-all underline" href={`mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent("Re: Votre message à Trail Tafaray")}`}>{message.email}</a>
            </div>
            <time className="text-xs text-stone-500" dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("fr-FR")}</time>
          </div>
          <p className="whitespace-pre-wrap break-words text-sm text-stone-800">{message.message}</p>
          <div className="flex flex-wrap gap-4 text-sm">
            <a className="text-[#A1532D] underline" href={`mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent("Re: Votre message à Trail Tafaray")}`}>Répondre par e-mail</a>
            {!message.lu && <button type="button" disabled={busy} onClick={() => void act(message.id, "PATCH")} className="text-blue-700 underline disabled:opacity-50">Marquer comme lu</button>}
            <button type="button" disabled={busy} onClick={() => void act(message.id, "DELETE")} className="text-red-700 underline disabled:opacity-50">Supprimer</button>
          </div>
        </article>
      ))}
      {total > PAGE_SIZE && (
        <div className="flex items-center gap-4 text-sm">
          <button type="button" disabled={offset === 0 || busy} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} className="underline disabled:opacity-40">Précédent</button>
          <span>{offset + 1}–{Math.min(offset + PAGE_SIZE, total)} / {total}</span>
          <button type="button" disabled={offset + PAGE_SIZE >= total || busy} onClick={() => setOffset(offset + PAGE_SIZE)} className="underline disabled:opacity-40">Suivant</button>
        </div>
      )}
    </div>
  );
}
