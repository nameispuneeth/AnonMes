import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { io } from "socket.io-client";
import { Copy, LogOut, RefreshCcw, Share2, SlidersVertical, Trash2 } from "lucide-react";
import { API_URL, clearToken, getToken } from "../utils/auth";

const STICKERS = ["🎉", "🌻", "🔥", "💌", "⭐"];
const MAX_VISIBLE = 30;
const SLUG_REGEX = /^[A-Za-z0-9_-]{3,30}$/;

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getMsgKey(m) {
  if (m?._id) return String(m._id);
  const ts = m?.sentAt ? new Date(m.sentAt).getTime() : 0;
  return `${ts}::${m?.message ?? ""}`;
}

function decorateMsg(m) {
  const key = getMsgKey(m);
  const h1 = hashString(key);
  const h2 = hashString(`${key}:y`);
  const h3 = hashString(`${key}:r`);
  const h4 = hashString(`${key}:s`);
  return {
    key,
    _id: m._id ? String(m._id) : null,
    raw: {
      ...(m._id ? { _id: m._id } : {}),
      message: m.message,
      sentAt: m.sentAt,
    },
    text: m.message ?? "",
    sentAt: m.sentAt,
    seen: Boolean(m.seen),
    openedAt: m.openedAt
      ? new Date(m.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : null,
    openedTs: m.openedAt ? new Date(m.openedAt).getTime() : 0,
    sticker: m.sticker && STICKERS.includes(m.sticker) ? m.sticker : STICKERS[h4 % STICKERS.length],
    x: (h1 % 10000) / 10000,
    y: (h2 % 10000) / 10000,
    r: ((h3 % 10000) / 10000) * 30 - 15,
  };
}

function formatRelative(sentAt) {
  if (!sentAt) return "";
  const diff = (Date.now() - new Date(sentAt).getTime()) / 1000;
  if (!Number.isFinite(diff) || diff < 5) return "Just now";
  const units = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  for (const [label, secs] of units) {
    const val = Math.floor(diff / secs);
    if (val > 0) return `${val} ${val === 1 ? label : `${label}s`} ago`;
  }
  const s = Math.floor(diff);
  return `${s}s ago`;
}

function toLocalDateTimeInput(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function PageSpinner() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div
        className="h-11 w-11 animate-spin rounded-full border-4 border-[#f5efe0]/25 border-t-[#f5efe0]"
        aria-label="Loading inbox"
      />
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const floorRef = useRef(null);
  const urlInputRef = useRef(null);
  const armTimerRef = useRef(null);
  const socketRef = useRef(null);
  const userIdRef = useRef("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [shareId, setShareId] = useState("");
  const [fresh, setFresh] = useState([]);
  const [history, setHistory] = useState([]);
  const [current, setCurrent] = useState(null);
  const [readerOpen, setReaderOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [stacked, setStacked] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [slug, setSlug] = useState("");
  const [expiry, setExpiry] = useState("");
  const [note, setNote] = useState("Copy");
  const [armed, setArmed] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [floorSize, setFloorSize] = useState({ width: 0, height: 0 });

  const shareUrl = shareId ? `${window.location.origin}/u/${shareId}` : "";

  const handleAuthFailure = useCallback(
    (message) => {
      clearToken();
      if (message) toast.error(message);
      navigate("/signin", { replace: true });
    },
    [navigate]
  );

  const applyMessages = useCallback((rawList) => {
    const seenIds = new Set();
    const nextFresh = [];
    const nextHistory = [];

    for (const raw of rawList) {
      const msg = decorateMsg(raw);
      if (seenIds.has(msg.key)) continue;
      seenIds.add(msg.key);
      if (msg.seen) {
        nextHistory.push(msg);
      } else {
        nextFresh.push(msg);
      }
    }

    nextHistory.sort((a, b) => (b.openedTs || 0) - (a.openedTs || 0));
    setFresh(nextFresh);
    setHistory(nextHistory);
  }, []);

  const fetchDetails = useCallback(
    async ({ silent = false } = {}) => {
      const token = getToken();
      if (!token) {
        navigate("/signin", { replace: true });
        return;
      }

      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await fetch(`${API_URL}/api/user/fetchuserdetails`, {
          method: "GET",
          headers: {
            authorization: token,
            "Content-Type": "application/json",
          },
        });
        const data = await res.json();

        if (data.status === "ok") {
          userIdRef.current = data.userId;
          setShareId(data.shareid || "");
          if (data.shareidexpiryDate) {
            const parsed = new Date(data.shareidexpiryDate);
            setExpiry(Number.isNaN(parsed.getTime()) ? "" : toLocalDateTimeInput(parsed));
          } else {
            setExpiry("");
          }
          applyMessages(Array.isArray(data.messages) ? data.messages : []);
          if (socketRef.current) {
            socketRef.current.emit("join", data.userId);
          }
          if (data.Expired) {
            setNote("Your link has expired. Pick a new expiry or generate a new link.");
            toast.error("Your link has expired.");
          }
        } else {
          const err = data.error || "Please sign in again.";
          const looksLikeAuth =
            res.status === 401 ||
            res.status === 403 ||
            /token|auth|login|unauth|not found|session|expired/i.test(err);
          if (looksLikeAuth) {
            handleAuthFailure(err);
          } else {
            toast.error(err);
            setNote(err);
          }
        }
      } catch {
        toast.error("Unable to load your inbox right now.");
        setNote("Network error while loading your inbox.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [applyMessages, handleAuthFailure, navigate]
  );

  useEffect(() => {
    const token = getToken();
    if (!token) {
      navigate("/signin", { replace: true });
      return undefined;
    }

    const socket = io(API_URL);
    socketRef.current = socket;

    const onNewMsg = (incoming) => {
      if (!incoming) return;
      const msg = decorateMsg(incoming);
      setFresh((prev) => {
        if (prev.some((x) => x.key === msg.key)) return prev;
        return [...prev, msg];
      });
      toast.info("New secret message arrived!");
    };

    const onConnect = () => {
      if (userIdRef.current) {
        socket.emit("join", userIdRef.current);
      }
    };

    socket.on("newmsg", onNewMsg);
    socket.on("connect", onConnect);

    fetchDetails();

    return () => {
      clearTimeout(armTimerRef.current);
      socket.off("newmsg", onNewMsg);
      socket.off("connect", onConnect);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [fetchDetails, navigate]);

  useLayoutEffect(() => {
    const el = floorRef.current;
    if (!el) return undefined;

    const measure = () => {
      setFloorSize({ width: el.clientWidth, height: el.clientHeight });
    };
    measure();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [loading]);

  const archiveCurrent = useCallback(() => {
    setCurrent((prev) => {
      if (!prev) return null;
      setHistory((hist) => {
        if (hist.some((m) => m.key === prev.key)) return hist;
        return [prev, ...hist];
      });
      return null;
    });
  }, []);

  const closeReader = useCallback(() => {
    setReaderOpen(false);
    archiveCurrent();
  }, [archiveCurrent]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (current) closeReader();
      else if (linkModalOpen) {
        setLinkModalOpen(false);
        setArmed(false);
      } else if (historyOpen) {
        setHistoryOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, linkModalOpen, historyOpen, closeReader]);

  const openMail = async (m) => {
    if (current) {
      setHistory((hist) => (hist.some((x) => x.key === current.key) ? hist : [current, ...hist]));
    }
    const now = new Date();
    const openedAt = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const openedTs = now.getTime();
    const optimistic = { ...m, seen: true, openedAt, openedTs };

    setFresh((prev) => prev.filter((x) => x.key !== m.key));
    setCurrent(optimistic);
    setReaderOpen(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setReaderOpen(true));
    });

    const token = getToken();
    if (!token) return;

    try {
      const res = await fetch(`${API_URL}/api/user/markseen`, {
        method: "POST",
        headers: {
          authorization: token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messageId: m._id,
          msg: m.raw,
        }),
      });
      const data = await res.json();
      if (data.status === "ok" && data.openedAt) {
        const syncedDate = new Date(data.openedAt);
        const syncedTime = syncedDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const syncedTs = syncedDate.getTime();
        setCurrent((prev) =>
          prev && prev.key === m.key ? { ...prev, openedAt: syncedTime, openedTs: syncedTs } : prev
        );
        setHistory((hist) =>
          hist.map((x) =>
            x.key === m.key ? { ...x, openedAt: syncedTime, openedTs: syncedTs } : x
          )
        );
      } else if (data.status !== "ok") {
        toast.error(data.error || "Could not save opened status.");
      }
    } catch {
      toast.error("Could not save opened status.");
    }
  };

  const deleteMessage = async (msg) => {
    const token = getToken();
    if (!token) {
      handleAuthFailure("Please sign in again.");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/user/deletemsg`, {
        method: "POST",
        headers: {
          authorization: token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ msg: msg.raw }),
      });
      const data = await res.json();
      if (data.status === "ok") {
        toast.success("Message deleted.");
        setFresh((prev) => prev.filter((x) => x.key !== msg.key));
        setHistory((prev) => prev.filter((x) => x.key !== msg.key));
        setCurrent((prev) => {
          if (prev && prev.key === msg.key) {
            setReaderOpen(false);
            return null;
          }
          return prev;
        });
      } else {
        toast.error(data.error || "Unable to delete message.");
      }
    } catch {
      toast.error("Network error while deleting message.");
    }
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setNote("Copied");
      setTimeout(() => {
        setNote("Copy");
      }, 2000)
    } catch {
      urlInputRef.current?.select();
    }
  };

  const shareLink = () => {
    if (!shareUrl) return;
    if (navigator.share) {
      navigator
        .share({
          title: "Send me a secret message",
          text: "Tell me something anonymously on AnonMes:",
          url: shareUrl,
        })
        .catch(() => { });
    } else {
      copyLink();
    }
  };

  const handleChangeUrl = async () => {
    if (!armed) {
      setArmed(true);
      setNote("Your old link will stop working. Tap again to confirm.");
      clearTimeout(armTimerRef.current);
      armTimerRef.current = setTimeout(() => setArmed(false), 5000);
      return;
    }

    clearTimeout(armTimerRef.current);
    setArmed(false);
    const token = getToken();
    if (!token) return handleAuthFailure("Please sign in again.");

    setBusyAction("change");
    try {
      const res = await fetch(`${API_URL}/api/user/changeurl`, {
        method: "GET",
        headers: { authorization: token },
      });
      const data = await res.json();
      if (data.status === "ok") {
        setShareId(data.urlToken);
        setExpiry("");
        setNote("Link changed");
        toast.success("Link changed.");
      } else {
        const err = data.error || "Unable to change link.";
        setNote(err);
        toast.error(err);
      }
    } catch {
      setNote("Network error while changing link.");
      toast.error("Network error while changing link.");
    } finally {
      setBusyAction("");
    }
  };

  const handleCustomSubmit = async (e) => {
    e.preventDefault();
    const cleaned = slug.trim();
    if (!SLUG_REGEX.test(cleaned)) {
      setNote("Use 3 to 30 letters, numbers, - or _.");
      return;
    }

    const token = getToken();
    if (!token) return handleAuthFailure("Please sign in again.");

    setBusyAction("custom");
    try {
      const res = await fetch(`${API_URL}/api/user/tocustomurl`, {
        method: "POST",
        headers: {
          authorization: token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ URL: cleaned }),
      });
      const data = await res.json();
      if (data.status === "ok") {
        setShareId(cleaned);
        setSlug("");
        setExpiry("");
        setNote("Link saved");
        toast.success("Custom link saved.");
      } else {
        const err = data.error || "Unable to save custom link.";
        setNote(err);
        toast.error(err);
      }
    } catch {
      setNote("Network error while saving custom link.");
      toast.error("Network error while saving custom link.");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveExpiry = async (e) => {
    e.preventDefault();
    if (!expiry) {
      setNote("Please choose a date & time.");
      return;
    }
    const chosen = new Date(expiry);
    if (Number.isNaN(chosen.getTime()) || chosen <= new Date()) {
      setNote("Expiry must be after the current date and time.");
      return;
    }

    const token = getToken();
    if (!token) return handleAuthFailure("Please sign in again.");

    setBusyAction("expiry");
    try {
      const res = await fetch(`${API_URL}/api/user/setexpiry`, {
        method: "POST",
        headers: {
          authorization: token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiry: chosen.toISOString() }),
      });
      const data = await res.json();
      if (data.status === "ok") {
        const msg = `Link expires on ${chosen.toLocaleString()}`;
        setNote(msg);
        toast.success(msg);
      } else {
        const err = data.error || "Unable to update expiry.";
        setNote(err);
        toast.error(err);
      }
    } catch {
      setNote("Network error while updating expiry.");
      toast.error("Network error while updating expiry.");
    } finally {
      setBusyAction("");
    }
  };

  const handleClearExpiry = async () => {
    const token = getToken();
    if (!token) return handleAuthFailure("Please sign in again.");

    setBusyAction("clearExpiry");
    try {
      const res = await fetch(`${API_URL}/api/user/setexpiry`, {
        method: "POST",
        headers: {
          authorization: token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiry: null }),
      });
      const data = await res.json();
      if (data.status === "ok") {
        setExpiry("");
        setNote("Link never expires");
        toast.success("Expiry cleared — link never expires.");
      } else {
        const err = data.error || "Unable to clear expiry.";
        setNote(err);
        toast.error(err);
      }
    } catch {
      setNote("Network error while clearing expiry.");
      toast.error("Network error while clearing expiry.");
    } finally {
      setBusyAction("");
    }
  };

  const handleLogout = () => {
    clearToken();
    socketRef.current?.disconnect();
    toast.success("Signed out");
    navigate("/");
  };

  const shown = fresh.slice(-MAX_VISIBLE);
  const side = Math.max(24, floorSize.width * 0.08);
  const room = Math.max(0, floorSize.width - 2 * side - 130);
  const band = Math.min(220, floorSize.height * 0.4);

  return (
    <div className="am-wine-bg flex h-dvh flex-col overflow-hidden text-[#f5efe0]">
      <header className="flex flex-wrap items-center gap-2 border-b border-[rgba(245,239,224,0.12)] px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="mr-auto flex items-baseline gap-3">
          <span className="font-script hidden text-[26px] leading-none font-bold sm:inline">
            AnonMes
          </span>

        </div>

        <button
          type="button"
          className="am-pill-btn"
          onClick={() => fetchDetails({ silent: true })}
          disabled={refreshing || loading}
          aria-label="Refresh messages"
          title="Refresh messages"
        >
          <RefreshCcw size={15} className={refreshing ? "animate-spin" : ""} />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        <button type="button" className="am-pill-btn" onClick={() => setStacked((s) => !s)}>
          {stacked ? "Scatter" : "Stack"}
        </button>

        <button
          type="button"
          className="am-pill-btn am-pill-btn-solid"
          onClick={() => setHistoryOpen(true)}
        >
          History ({history.length})
        </button>

        <button
          type="button"
          className="am-pill-btn am-pill-btn-danger"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
        >
          <LogOut size={15} />
          <span className="hidden sm:inline">Log out</span>
        </button>
      </header>

      <section
        className="border-b border-[rgba(245,239,224,0.12)] px-4 py-3 text-center sm:px-6 mb-2"
        aria-label="Your secret message link"
      >
        <div className="mx-auto flex max-w-[560px] items-center justify-center gap-2">
          <input
            ref={urlInputRef}
            value={shareUrl}
            readOnly
            placeholder="Loading link..."
            aria-label="Your link"
            className="am-focus min-w-0 flex-1 rounded-full border-0 bg-[#fffdf7] px-4 py-2 text-sm text-[#3b1f28]"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="am-pill-btn shrink-0"
            onClick={copyLink}
            disabled={!shareUrl}
            aria-label="Copy link"
          >
            <Copy size={14} />
            <span className="hidden sm:inline">{note}</span>
          </button>
          <button
            type="button"
            className="am-pill-btn shrink-0"
            onClick={shareLink}
            disabled={!shareUrl}
            aria-label="Share link"
          >
            <Share2 size={14} />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button
            type="button"
            className="am-pill-btn shrink-0"
            style={{ padding: "8px 10px" }}
            aria-label="Link configuration"
            aria-haspopup="dialog"
            aria-expanded={linkModalOpen}
            title="Link configuration"
            onClick={() => {
              setArmed(false);
              setLinkModalOpen(true);
            }}
          >
            <SlidersVertical size={16} />
          </button>
        </div>


      </section>

      {loading ? (
        <PageSpinner />
      ) : (
        <main ref={floorRef} className="relative flex-1 overflow-auto">
          {fresh.length > MAX_VISIBLE && (
            <p className="pointer-events-none absolute top-2.5 m-0 w-full text-center text-sm text-[#bfae9f]">
              +{fresh.length - MAX_VISIBLE} more underneath
            </p>
          )}

          {fresh.length === 0 && !current && (
            <p className="mt-[26vh] px-6 text-center text-sm text-[#bfae9f]">
              No new messages. Share your link to get some.
            </p>
          )}

          {floorSize.width > 0 &&
            shown.map((m, i) => {
              const left = stacked
                ? floorSize.width / 2 - 65 + m.x * 16 - 8
                : side + m.x * room;
              const top = stacked
                ? Math.max(24, floorSize.height - 130 - Math.max(0, i - shown.length + 12) * 4)
                : Math.max(36, floorSize.height - 120 - m.y * band);
              const turn = stacked ? m.r / 3 : m.r;

              return (
                <button
                  key={m.key}
                  type="button"
                  className="am-inbox-mail"
                  style={{
                    left: `${left}px`,
                    top: `${top}px`,
                    transform: `rotate(${turn}deg)`,
                  }}
                  aria-label="Open new message"
                  onClick={() => openMail(m)}
                />
              );
            })}
        </main>
      )}

      {current && (
        <>
          <div className="am-reader-backdrop" onClick={closeReader} aria-hidden="true" />
          <div className="am-reader" role="dialog" aria-modal="true" aria-label="Opened message">
            <button
              type="button"
              className="am-pill-btn am-pill-btn-solid am-reader-close"
              onClick={closeReader}
              aria-label="Close message"
            >
              ✕
            </button>
            <div className={`am-reader-env ${readerOpen ? "open" : ""}`}>
              <div className="am-reader-letter custom-scrollbar">
                <div className="mb-2 border-b border-dashed border-[#cfc6ae] pb-1.5 text-right text-xs leading-normal text-[#8a6f6f]">
                  <span>{formatRelative(current.sentAt)}</span>
                </div>
                <p className="m-0 mb-3 whitespace-pre-wrap">{current.text}</p>
                <div className="am-sticker">{current.sticker}</div>
              </div>
              <div className="am-reader-front" />
              <div className="am-reader-flap" />
            </div>
          </div>
        </>
      )}

      {linkModalOpen && (
        <>
          <div
            className="am-reader-backdrop"
            style={{ zIndex: 550 }}
            onClick={() => {
              setLinkModalOpen(false);
              setArmed(false);
            }}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Your secret message link configuration"
            className="am-paper-card top-1/2 left-1/2 w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 p-6 text-left"
            style={{
              position: "fixed",
              zIndex: 560,
              maxHeight: "calc(100dvh - 32px)",
              overflowY: "auto",
            }}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="m-0 text-[20px] font-bold text-[#3b1f28]">Your secret message link</h2>
              <button
                type="button"
                className="am-focus flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#cfc6ae] bg-white text-sm text-[#3b1f28] hover:bg-[#f5efe0]"
                aria-label="Close link configuration"
                onClick={() => {
                  setLinkModalOpen(false);
                  setArmed(false);
                }}
              >
                ✕
              </button>
            </div>

            <div className="mb-3 flex gap-2">
              <input
                value={shareUrl}
                readOnly
                aria-label="Your current link"
                className="am-focus min-w-0 flex-1 rounded-lg border border-[#cfc6ae] bg-white px-3.5 py-2.5 text-sm text-[#3b1f28]"
                onFocus={(e) => e.currentTarget.select()}
              />
              <button
                type="button"
                onClick={copyLink}
                disabled={!shareUrl}
                className="am-focus shrink-0 cursor-pointer rounded-full border border-[#7f1d1d] bg-[#7f1d1d] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                Copy
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={shareLink}
                disabled={!shareUrl}
                className="am-focus inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#cfc6ae] bg-white px-4 py-2 text-sm font-semibold text-[#3b1f28] hover:bg-[#f5efe0] disabled:opacity-60"
              >
                <Share2 size={14} />
                Share
              </button>
              <button
                type="button"
                onClick={handleChangeUrl}
                disabled={busyAction === "change"}
                className={`am-focus flex-1 cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold disabled:opacity-60 ${armed
                  ? "border-[#7f1d1d] bg-[#7f1d1d] text-white"
                  : "border-[#cfc6ae] bg-white text-[#3b1f28] hover:bg-[#f5efe0]"
                  }`}
              >
                {busyAction === "change"
                  ? "Changing..."
                  : armed
                    ? "Confirm change"
                    : "Change link"}
              </button>
            </div>

            <hr className="my-5 border-0 border-t border-dashed border-[#cfc6ae]" />

            <form onSubmit={handleCustomSubmit} className="mb-5">
              <label
                htmlFor="custom-link-slug"
                className="mb-1.5 block text-sm font-semibold text-[#3b1f28]"
              >
                Custom link
              </label>
              <div className="flex gap-2">
                <input
                  id="custom-link-slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="your-name"
                  pattern="[A-Za-z0-9_\-]{3,30}"
                  title="3 to 30 letters, numbers, - or _"
                  required
                  className="am-focus min-w-0 flex-1 rounded-lg border border-[#cfc6ae] bg-white px-3.5 py-2.5 text-sm text-[#3b1f28] placeholder:text-[#8a6f6f]"
                />
                <button
                  type="submit"
                  disabled={busyAction === "custom"}
                  className="am-focus shrink-0 cursor-pointer rounded-full border border-[#cfc6ae] bg-white px-4 py-2 text-sm font-semibold text-[#3b1f28] hover:bg-[#f5efe0] disabled:opacity-60"
                >
                  {busyAction === "custom" ? "Saving..." : "Save link"}
                </button>
              </div>
              <p className="mt-1 mb-0 text-xs text-[#8a6f6f]">
                3 to 30 letters, numbers, - or _
              </p>
            </form>

            <form onSubmit={handleSaveExpiry}>
              <label
                htmlFor="link-expiry-input"
                className="mb-1.5 block text-sm font-semibold text-[#3b1f28]"
              >
                Set expiry date &amp; time
              </label>
              <input
                id="link-expiry-input"
                type="datetime-local"
                value={expiry}
                min={toLocalDateTimeInput(new Date())}
                onChange={(e) => setExpiry(e.target.value)}
                className="am-focus mb-2.5 w-full rounded-lg border border-[#cfc6ae] bg-white px-3.5 py-2.5 text-sm text-[#3b1f28]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={busyAction === "expiry"}
                  className="am-focus flex-1 cursor-pointer rounded-full border border-[#7f1d1d] bg-[#7f1d1d] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
                >
                  {busyAction === "expiry" ? "Saving..." : "Save expiry"}
                </button>
                <button
                  type="button"
                  onClick={handleClearExpiry}
                  disabled={busyAction === "clearExpiry"}
                  className="am-focus flex-1 cursor-pointer rounded-full border border-[#cfc6ae] bg-white px-4 py-2 text-sm font-semibold text-[#3b1f28] hover:bg-[#f5efe0] disabled:opacity-60"
                >
                  {busyAction === "clearExpiry" ? "Clearing..." : "Never expires"}
                </button>
              </div>
            </form>

            {note && (
              <p
                className="mt-4 mb-0 rounded-md bg-[#f5efe0] px-3 py-2 text-center text-xs font-medium text-[#3b1f28]"
                role="status"
              >
                {note}
              </p>
            )}
          </div>
        </>
      )}

      {historyOpen && (
        <>
          <div
            className="am-reader-backdrop"
            style={{ zIndex: 590 }}
            onClick={() => setHistoryOpen(false)}
            aria-hidden="true"
          />
          <aside className="am-history-drawer custom-scrollbar" aria-label="Opened messages history">
            <div className="flex items-center justify-between gap-2 border-b border-[rgba(245,239,224,0.14)] pb-3">
              <h2 className="m-0 text-base font-semibold text-[#f5efe0]">
                History ({history.length})
              </h2>
              <button
                type="button"
                className="am-pill-btn"
                style={{ padding: "6px 12px" }}
                onClick={() => setHistoryOpen(false)}
              >
                ✕ Close
              </button>
            </div>

            {history.length === 0 ? (
              <p className="mt-8 text-center text-sm text-[#bfae9f]">
                Messages you open will show up here.
              </p>
            ) : (
              history.map((m) => (
                <article key={m.key} className="am-old-card">
                  <p className="m-0 mb-3 whitespace-pre-wrap">{m.text}</p>
                  <div className="am-sticker">{m.sticker}</div>
                  <div className="mt-1 flex items-center justify-between gap-2 border-t border-dashed border-[#e5ded0] pt-2 text-xs text-[#8a6f6f]">
                    <span>
                      Opened at {m.openedAt}
                      {m.sentAt ? ` · ${formatRelative(m.sentAt)}` : ""}
                    </span>
                    <button
                      type="button"
                      className="am-focus inline-flex shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-1 text-[#8a6f6f] hover:bg-[#f5efe0] hover:text-[#7f1d1d]"
                      onClick={() => deleteMessage(m)}
                      aria-label="Delete message"
                      title="Delete message"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              ))
            )}
          </aside>
        </>
      )}
    </div>
  );
}
