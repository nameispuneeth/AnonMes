import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ArrowLeft, LogOut, RefreshCcw, Share2, Trash2 } from "lucide-react";
import { API_URL, clearToken, getToken } from "../utils/auth";
import { decorateMsg, formatRelative } from "../utils/messages";
import StoryShareModal from "./StoryShareModal";

function PageSpinner() {
  return (
    <div className="flex flex-1 items-center justify-center py-24">
      <div
        className="h-11 w-11 animate-spin rounded-full border-4 border-[#f5efe0]/25 border-t-[#f5efe0]"
        aria-label="Loading history"
      />
    </div>
  );
}

export default function History() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialHistory = Array.isArray(location.state?.history) ? location.state.history : null;

  const [history, setHistory] = useState(initialHistory ?? []);
  const [shareId, setShareId] = useState(location.state?.shareId || "");
  const [shareMsg, setShareMsg] = useState(null);
  const [loading, setLoading] = useState(initialHistory === null);
  const [refreshing, setRefreshing] = useState(false);

  const shareUrl = shareId ? `${window.location.origin}/u/${shareId}` : "";

  const handleAuthFailure = useCallback(
    (message) => {
      clearToken();
      if (message) toast.error(message);
      navigate("/signin", { replace: true });
    },
    [navigate]
  );

  const fetchHistory = useCallback(
    async ({ silent = false } = {}) => {
      const token = getToken();
      if (!token) {
        navigate("/signin", { replace: true });
        return;
      }

      if (silent) setRefreshing(true);
      else setLoading((prev) => prev && initialHistory === null);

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
          setShareId(data.shareid || "");
          const seenIds = new Set();
          const opened = [];
          for (const raw of Array.isArray(data.messages) ? data.messages : []) {
            const msg = decorateMsg(raw);
            if (!msg.seen || seenIds.has(msg.key)) continue;
            seenIds.add(msg.key);
            opened.push(msg);
          }
          opened.sort((a, b) => (b.openedTs || 0) - (a.openedTs || 0));
          setHistory(opened);
        } else {
          const err = data.error || "Please sign in again.";
          const looksLikeAuth =
            res.status === 401 ||
            res.status === 403 ||
            /token|auth|login|unauth|not found|session|expired/i.test(err);
          if (looksLikeAuth) handleAuthFailure(err);
          else toast.error(err);
        }
      } catch {
        toast.error("Unable to load history right now.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [handleAuthFailure, initialHistory, navigate]
  );

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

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
        setHistory((prev) => prev.filter((x) => x.key !== msg.key));
      } else {
        toast.error(data.error || "Unable to delete message.");
      }
    } catch {
      toast.error("Network error while deleting message.");
    }
  };

  const handleLogout = () => {
    clearToken();
    toast.success("Signed out");
    navigate("/");
  };

  return (
    <div className="am-wine-bg flex min-h-dvh flex-col text-[#f5efe0]">
      <header className="flex flex-wrap items-center gap-2 border-b border-[rgba(245,239,224,0.12)] px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="mr-auto flex items-baseline gap-3">
          <Link
            to="/"
            className="font-script hidden text-[26px] leading-none font-bold text-[#f5efe0] no-underline sm:inline"
          >
            AnonMes
          </Link>
          <h1 className="m-0 text-[20px] font-semibold tracking-[-0.2px] sm:text-[22px]">
            History ({history.length})
          </h1>
        </div>

        <Link to="/" className="am-pill-btn am-pill-btn-solid">
          <ArrowLeft size={15} />
          <span>Inbox</span>
        </Link>

        <button
          type="button"
          className="am-pill-btn"
          onClick={() => fetchHistory({ silent: true })}
          disabled={refreshing || loading}
          aria-label="Refresh history"
          title="Refresh history"
        >
          <RefreshCcw size={15} className={refreshing ? "animate-spin" : ""} />
          <span className="hidden sm:inline">Refresh</span>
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

      {loading ? (
        <PageSpinner />
      ) : (
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {history.length === 0 ? (
            <div className="mt-[18vh] text-center">
              <p className="m-0 mb-4 text-sm text-[#bfae9f]">
                Messages you open will show up here.
              </p>
              <Link to="/" className="am-pill-btn">
                <ArrowLeft size={14} />
                Back to inbox
              </Link>
            </div>
          ) : (
            <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
              {history.map((m) => (
                <article
                  key={m.key}
                  className="am-old-card mb-4 block w-full break-inside-avoid"
                  style={{ marginTop: 0 }}
                >
                  <p className="m-0 mb-3 whitespace-pre-wrap">{m.text}</p>
                  <div className="am-sticker">{m.sticker}</div>
                  <div className="mt-1 flex items-center justify-between gap-2 border-t border-dashed border-[#e5ded0] pt-2 text-xs text-[#8a6f6f]">
                    <span>
                      {m.openedAt ? `Opened at ${m.openedAt}` : "Opened"}
                      {m.sentAt ? ` · ${formatRelative(m.sentAt)}` : ""}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        className="am-focus inline-flex cursor-pointer items-center justify-center rounded border-0 bg-transparent p-1 text-[#8a6f6f] hover:bg-[#f5efe0] hover:text-[#7f1d1d]"
                        onClick={() => setShareMsg(m)}
                        aria-label="Share as Story or Status"
                        title="Share as Story or Status"
                      >
                        <Share2 size={14} />
                      </button>
                      <button
                        type="button"
                        className="am-focus inline-flex cursor-pointer items-center justify-center rounded border-0 bg-transparent p-1 text-[#8a6f6f] hover:bg-[#f5efe0] hover:text-[#7f1d1d]"
                        onClick={() => deleteMessage(m)}
                        aria-label="Delete message"
                        title="Delete message"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </main>
      )}
      {shareMsg && (
        <StoryShareModal
          message={shareMsg}
          shareUrl={shareUrl}
          onClose={() => setShareMsg(null)}
        />
      )}
    </div>
  );
}
