import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { Copy, Download, Share2 } from "lucide-react";
import { renderStoryBlob, triggerDownload } from "../utils/storyCard";

const LINK_PROMPTS = [
  { label: "Anonymous", text: "Send me secret\nmessages!", sticker: "💌" },
  { label: "Confession", text: "Tell me something you\nnever told me.", sticker: "🔥" },
  { label: "Advice", text: "Give me honest advice\nor feedback.", sticker: "🌻" },
  { label: "AMA", text: "Ask me anything —\nno names shown.", sticker: "⭐" },
];

export default function StoryShareModal({
  message,
  mode = "message",
  shareUrl = "",
  onClose,
}) {
  const isLinkMode = mode === "link";
  const latestUrlRef = useRef("");
  const [promptIndex, setPromptIndex] = useState(0);
  const [customText, setCustomText] = useState(LINK_PROMPTS[0].text);
  const [blob, setBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [generating, setGenerating] = useState(true);
  const [sharing, setSharing] = useState(false);

  const activePrompt = LINK_PROMPTS[promptIndex];
  const displayUrl = shareUrl ? shareUrl.replace(/^https?:\/\//, "") : "";
  const cardText = isLinkMode ? customText : message?.text;
  const cardSticker = isLinkMode ? activePrompt.sticker : message?.sticker;
  const filename = isLinkMode ? "anonmes-link-story.png" : "anonmes-story.png";

  useEffect(() => {
    return () => {
      if (latestUrlRef.current) {
        URL.revokeObjectURL(latestUrlRef.current);
        latestUrlRef.current = "";
      }
    };
  }, []);

  useEffect(() => {
    if (!isLinkMode && !message) return undefined;
    let active = true;

    const timer = setTimeout(() => {
      setGenerating(true);
      renderStoryBlob({
        text: cardText,
        sticker: cardSticker,
        shareUrl,
        eyebrow: isLinkMode ? "SEND ME A SECRET" : "SECRET MESSAGE FOR ME",
        caption: isLinkMode ? displayUrl : "",
        footerText: isLinkMode ? "Paste your link sticker below." : "Say it without saying who.",
        showFooterUrl: !isLinkMode,
      })
        .then((nextBlob) => {
          if (!active) return;
          const nextUrl = URL.createObjectURL(nextBlob);
          if (latestUrlRef.current) URL.revokeObjectURL(latestUrlRef.current);
          latestUrlRef.current = nextUrl;
          setBlob(nextBlob);
          setPreviewUrl(nextUrl);
        })
        .catch(() => {
          if (active) toast.error("Could not generate share card.");
        })
        .finally(() => {
          if (active) setGenerating(false);
        });
    }, isLinkMode ? 150 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isLinkMode, message, cardText, cardSticker, shareUrl, displayUrl]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleDownload = () => {
    if (!blob) return;
    triggerDownload(blob, filename);
    toast.success("Story image downloaded! Upload it to Instagram or WhatsApp Status.");
  };

  const handleShare = async () => {
    if (!blob) return;
    const file = new File([blob], filename, { type: "image/png" });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      setSharing(true);
      try {
        await navigator.share({
          files: [file],
          title: "AnonMes",
          text: shareUrl ? `Send me a secret message: ${shareUrl}` : "Send me a secret message!",
        });
      } catch (err) {
        if (err?.name !== "AbortError") {
          handleDownload();
        }
      } finally {
        setSharing(false);
      }
      return;
    }

    handleDownload();
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied! Paste it as a link sticker on your Story.");
    } catch {
      toast.error("Could not copy link.");
    }
  };

  return (
    <>
      <div
        className="am-reader-backdrop"
        style={{ zIndex: 610 }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isLinkMode ? "Share link to Story or Status" : "Share as Story or Status"}
        className="am-paper-card top-1/2 left-1/2 w-[min(360px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 p-5 text-center"
        style={{
          position: "fixed",
          zIndex: 620,
          maxHeight: "calc(100dvh - 32px)",
          overflowY: "auto",
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="m-0 text-[18px] font-bold text-[#3b1f28]">
            {isLinkMode ? "Add link to Story / Status" : "Share as Story / Status"}
          </h2>
          <button
            type="button"
            className="am-focus flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#cfc6ae] bg-white text-sm text-[#3b1f28] hover:bg-[#f5efe0]"
            onClick={onClose}
            aria-label="Close share preview"
          >
            ✕
          </button>
        </div>

        <div className="mx-auto mb-3 flex aspect-[9/16] max-h-[48dvh] items-center justify-center overflow-hidden rounded-xl bg-[#170b10] shadow-md">
          {generating ? (
            <div
              className="h-9 w-9 animate-spin rounded-full border-4 border-[#f5efe0]/25 border-t-[#f5efe0]"
              aria-label="Generating story card"
            />
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="Story preview card"
              className="h-full w-full object-contain"
            />
          ) : (
            <p className="px-4 text-xs text-[#bfae9f]">Preview unavailable.</p>
          )}
        </div>

        {isLinkMode && (
          <div className="mb-3 space-y-2 text-left">
            <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Prompt style">
              {LINK_PROMPTS.map((p, idx) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setPromptIndex(idx);
                    setCustomText(p.text);
                  }}
                  aria-pressed={promptIndex === idx && customText === p.text}
                  className={`am-focus cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    promptIndex === idx && customText === p.text
                      ? "border-[#7f1d1d] bg-[#7f1d1d] text-white"
                      : "border-[#cfc6ae] bg-[#f5efe0] text-[#3b1f28] hover:bg-[#e8e2d4]"
                  }`}
                >
                  {p.sticker} {p.label}
                </button>
              ))}
            </div>
            <textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              rows={2}
              maxLength={120}
              aria-label="Edit card text"
              placeholder="Write your prompt..."
              className="am-focus w-full resize-none rounded-lg border border-[#cfc6ae] bg-white px-3 py-2 text-center text-sm text-[#3b1f28] placeholder:text-[#8a6f6f]"
            />
          </div>
        )}

        <button
          type="button"
          onClick={handleShare}
          disabled={!blob || sharing}
          className="am-seal-btn mb-2.5"
          style={{ fontSize: 14, minHeight: 44 }}
        >
          <Share2 size={15} />
          {sharing ? "Opening share..." : "Share to Instagram / WhatsApp"}
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!blob}
            className="am-focus inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#cfc6ae] bg-white px-3 py-2 text-xs font-semibold text-[#3b1f28] hover:bg-[#f5efe0] disabled:opacity-60"
          >
            <Download size={14} />
            Download PNG
          </button>
          {shareUrl && (
            <button
              type="button"
              onClick={handleCopyLink}
              className="am-focus inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#cfc6ae] bg-white px-3 py-2 text-xs font-semibold text-[#3b1f28] hover:bg-[#f5efe0]"
            >
              <Copy size={14} />
              Copy link
            </button>
          )}
        </div>

        <p className="mt-3 mb-0 text-[11px] leading-relaxed text-[#8a6f6f]">
          {isLinkMode
            ? "Share the image to your Story or Status, then tap Copy link to add it as a clickable link sticker."
            : "On mobile, tap Share to post directly to Instagram Stories or WhatsApp Status. On desktop, download the PNG and upload it."}
        </p>
      </div>
    </>
  );
}
