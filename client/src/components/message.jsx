import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import NotFound from "../NotFoundPage";
import { API_URL } from "../utils/auth";

const MAX_LENGTH = 500;

const STICKERS = ["💌", "🌻", "🔥", "🎉", "⭐"];
const PEEK_LINES = [
  "I wish we talked more.",
  "You're doing better than you think.",
  "Who made you this funny?",
  "Your demo was really good!",
];

function seeded(seed) {
  const x = Math.sin(seed * 41.3 + 7.9) * 43758.5453;
  return x - Math.floor(x);
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function FloatingEnvelopes() {
  const items = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        left: seeded(i * 3 + 1) * 100,
        duration: 12 + seeded(i * 3 + 2) * 14,
        delay: -seeded(i * 3 + 3) * 20,
      })),
    []
  );

  return items.map((item, i) => (
    <i
      key={i}
      className="am-float-env"
      aria-hidden="true"
      style={{
        left: `${item.left}vw`,
        animationDuration: `${item.duration}s`,
        animationDelay: `${item.delay}s`,
      }}
    />
  ));
}

function SentView({ onSendAnother }) {
  const [peekIndex, setPeekIndex] = useState(0);
  const peekRef = useRef(null);

  useEffect(() => {
    const calm = prefersReducedMotion();
    if (calm) return undefined;

    const timer = setInterval(() => {
      setPeekIndex((n) => (n + 1) % PEEK_LINES.length);
      if (peekRef.current?.animate) {
        peekRef.current.animate(
          [{ opacity: 0, transform: "translateY(8px) rotate(-2deg)" }, {}],
          { duration: 350 }
        );
      }
    }, 2800);

    const spawned = [];
    const glyphs = ["♥", "💌", "✨"];
    for (let i = 0; i < 36; i++) {
      const h = document.createElement("b");
      h.textContent = glyphs[i % glyphs.length];
      h.setAttribute("aria-hidden", "true");
      h.style.cssText =
        "position:fixed;left:50%;top:30%;z-index:5;pointer-events:none;color:#d94a4a;font-size:20px";
      document.body.appendChild(h);
      spawned.push(h);
      if (h.animate) {
        const anim = h.animate(
          [
            {},
            {
              transform: `translate(${(Math.random() - 0.5) * 90}vw, ${(Math.random() - 0.3) * 70}vh) rotate(${Math.random() * 360}deg)`,
              opacity: 0,
            },
          ],
          {
            duration: 1000 + Math.random() * 800,
            easing: "cubic-bezier(.2,.7,.4,1)",
            fill: "forwards",
          }
        );
        anim.onfinish = () => h.remove();
      }
    }

    return () => {
      clearInterval(timer);
      spawned.forEach((el) => el.remove());
    };
  }, []);

  return (
    <main className="am-paper-card w-full max-w-[440px] p-6 text-center">
      <div className="am-wax-seal am-stamp-seal mx-auto mb-4 h-[88px] w-[88px] text-[40px]" aria-hidden="true">
        ♥
      </div>
      <h2 className="m-0 mb-2 text-[22px] font-bold">Your secret is on its way 🎉</h2>
      <hr className="my-5 border-0 border-t border-dashed border-[#cfc6ae]" />
      <h2 className="m-0 mb-2 text-[20px] font-bold">What would your friends tell you?</h2>
      <div
        ref={peekRef}
        className="am-ruled-paper-warm my-3 grid min-h-[92px] place-items-center rounded-md px-3.5 py-3 text-[18px] leading-[28px] text-[#3b1f28]"
        style={{ transform: "rotate(-2deg)" }}
      >
        “{PEEK_LINES[peekIndex]}”
      </div>
      {/* <ol className="my-4 pl-6 text-left text-[15px] leading-8 text-[#3b1f28]">
        <li>Create your link</li>
        <li>Share it with friends</li>
        <li>Open your secret envelopes</li>
      </ol> */}
      <Link to="/signup" className="am-seal-btn mt-3">
        Get your own link
      </Link>
      <button
        type="button"
        onClick={onSendAnother}
        className="am-focus mt-3.5 inline-block cursor-pointer border-0 bg-transparent p-0 text-[15px] font-semibold text-[#7f1d1d] hover:underline"
      >
        Send another message
      </button>
    </main>
  );
}

export default function Message() {
  const { token } = useParams();
  const textareaRef = useRef(null);
  const animTimerRef = useRef(null);

  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [sticker, setSticker] = useState("💌");
  const [isValid, setIsValid] = useState(true);
  const [invalidError, setInvalidError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [sent, setSent] = useState(false);

  const validateToken = useCallback(async () => {
    setLoading(true);
    setInvalidError("");
    try {
      const response = await fetch(`${API_URL}/api/sendmsg/validtoken`, {
        method: "GET",
        headers: { authorization: token },
      });
      const data = await response.json();
      if (data.status === "ok") {
        setName(data.name || "your friend");
        setIsValid(true);
      } else {
        setInvalidError(data.error || "This link isn't valid or has expired.");
        setIsValid(false);
      }
    } catch {
      setInvalidError("Unable to verify this link right now.");
      setIsValid(false);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    setSent(false);
    setAnimating(false);
    setMsg("");
    validateToken();
    return () => clearTimeout(animTimerRef.current);
  }, [validateToken]);


  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = msg.trim();
    if (!trimmed) {
      textareaRef.current?.focus();
      toast.error("Write a message first.");
      return;
    }

    setSending(true);
    try {
      const response = await fetch(`${API_URL}/api/sendmsg/sendMessage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authorization: token,
        },
        body: JSON.stringify({ message: trimmed, sticker }),
      });
      const data = await response.json();
      if (data.status === "ok") {
        setMsg("");
        if (prefersReducedMotion()) {
          setSent(true);
        } else {
          setAnimating(true);
          clearTimeout(animTimerRef.current);
          animTimerRef.current = setTimeout(() => {
            setAnimating(false);
            setSent(true);
          }, 2500);
        }
      } else {
        toast.error(data.error || "Unable to send message.");
      }
    } catch {
      toast.error("Network error while sending message.");
    } finally {
      setSending(false);
    }
  };

  const handleSendAnother = async () => {
    setSent(false);
    setSticker("💌");
    await validateToken();
  };

  if (!loading && !isValid) {
    return <NotFound message={invalidError} />;
  }

  const initial = (name.trim()[0] || "?").toUpperCase();

  return (
    <div className="am-wine-bg relative flex min-h-dvh flex-col items-center justify-center gap-4 overflow-x-hidden px-4 py-6 text-[#f5efe0]">
      <FloatingEnvelopes />

      <Link
        to="/"
        className="font-script relative z-10 m-0 text-[40px] leading-none font-bold text-[#f5efe0] no-underline"
      >
        AnonMes
      </Link>

      {loading ? (
        <div
          className="relative z-10 my-16 h-11 w-11 animate-spin rounded-full border-4 border-[#f5efe0]/25 border-t-[#f5efe0]"
          aria-label="Loading"
        />
      ) : sent ? (
        <SentView onSendAnother={handleSendAnother} />
      ) : (
        <form className="am-paper-card mt-6 w-full max-w-[440px] p-6 text-center" onSubmit={handleSubmit}>
          <div
            className="am-wax-seal mx-auto -mt-[52px] mb-3 h-16 w-16 border-4 border-[#fffdf7] text-[26px] font-bold"
            aria-hidden="true"
          >
            {initial}
          </div>
          <h2 className="m-0 mb-2 wrap-anywhere text-[22px] font-bold">
            Tell {name} a secret
          </h2>



          <textarea
            ref={textareaRef}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            maxLength={MAX_LENGTH}
            aria-label="Your message"
            placeholder="Say it without saying who."
            required
            className="am-ruled-paper am-focus custom-scrollbar h-[196px] w-full resize-y rounded-md border border-[#e8e2d4] px-3.5 py-0 text-[15px] leading-[28px] text-[#3b1f28] placeholder:text-[#8a6f6f]"
          />

          <p className="mt-1 mb-3 text-right text-xs text-[#8a6f6f]">
            {msg.length} / {MAX_LENGTH}
          </p>

          <div className="mb-3 flex flex-wrap justify-center gap-2" role="group" aria-label="Pick a sticker">
            {STICKERS.map((s) => (
              <button
                key={s}
                type="button"
                className="am-chip am-chip-sticker am-focus"
                aria-pressed={sticker === s}
                onClick={() => setSticker(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <button type="submit" className="am-seal-btn mt-3" disabled={sending || animating}>
            {sending ? (
              <span
                className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden="true"
              />
            ) : (
              "Seal and send"
            )}
          </button>
        </form>
      )}

      {animating && (
        <div className="am-send-stage" aria-hidden="true">
          <div className="am-send-env">
            <div className="am-send-note" />
            <div className="am-send-front" />
            <div className="am-send-flap" />
            <div className="am-wax-seal am-send-seal">♥</div>
          </div>
        </div>
      )}
    </div>
  );
}
