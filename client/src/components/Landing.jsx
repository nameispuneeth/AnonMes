import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

const SAMPLE_LINES = [
  "You're doing better than you think.",
  "I wish we talked more.",
  "Your demo was really good!",
  "Who made you this funny?",
  "Thank you for last week.",
];

const mix = (from, to, t) => from + (to - from) * t;

function seeded(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export default function Landing() {
  const stageRef = useRef(null);
  const heroRef = useRef(null);
  const bigRef = useRef(null);
  const flapRef = useRef(null);
  const sealRef = useRef(null);
  const letterRef = useRef(null);
  const mailRefs = useRef([]);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 600 : false
  );
  const [peek, setPeek] = useState(null);

  const count = isMobile ? 18 : 34;
  const chosen = Math.floor(count / 2);

  const mails = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        a: seeded(i * 3 + 1),
        b: i === chosen ? 0 : seeded(i * 3 + 2),
        c: seeded(i * 3 + 3),
        text: SAMPLE_LINES[i % SAMPLE_LINES.length],
      })),
    [count, chosen]
  );

  useEffect(() => {
    const update = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const scale = W < 600 ? 0.55 : 1;
      const raw = Math.min(1, Math.max(0, window.scrollY / (H * 2.4)));
      const step = (from, to) => {
        const v = Math.min(1, Math.max(0, (raw - from) / (to - from)));
        return v * v * (3 - 2 * v);
      };

      const come = step(0.1, 0.5);
      const open = step(0.55, 0.75);
      const pop = step(0.75, 1);

      const startPos = (m, i) => ({
        x: (i / (count - 1)) * (W - 120) + (m.a - 0.5) * 60,
        y: H - 75 - m.b * H * 0.2,
        r: (m.a - 0.5) * 50,
      });

      mails.forEach((m, i) => {
        const el = mailRefs.current[i];
        if (!el) return;
        const p = startPos(m, i);
        const delay = 0.1 + (1 - m.b) * 0.18 + m.c * 0.05;
        const own = step(delay, delay + 0.2);
        const y = mix(p.y, 55 + m.c * H * 0.1, own);
        el.style.transform = `translate(${p.x}px, ${y}px) rotate(${p.r}deg) scale(${scale})`;
      });

      const big = bigRef.current;
      if (big && mails[chosen]) {
        const p = startPos(mails[chosen], chosen);
        const size = Math.min(1, W / 360, H / 500);
        const x = mix(p.x + 60, W / 2, come);
        const y = mix(p.y + 40, H / 2 + 10 + 100 * size, come);
        const sc = mix((120 * scale) / 320, size, come);
        big.style.transform = `translate(${x}px, ${y}px) rotate(${p.r * (1 - come)}deg) scale(${sc}) translate(-160px, -100px)`;
        big.style.zIndex = come > 0 ? "22" : "5";
      }

      if (flapRef.current) {
        flapRef.current.style.transform = `rotateX(${open * 180}deg)`;
        flapRef.current.style.zIndex = open > 0.5 ? "0" : "4";
      }
      if (sealRef.current) {
        sealRef.current.style.opacity = String(1 - Math.min(1, open * 3));
      }
      if (letterRef.current) {
        letterRef.current.style.transform = `translateY(${-220 * pop}px)`;
        letterRef.current.style.visibility = open > 0 ? "visible" : "hidden";
      }
      if (heroRef.current) {
        heroRef.current.style.opacity = String(Math.max(0, 1 - raw * 12));
        heroRef.current.style.visibility = raw < 0.083 ? "visible" : "hidden";
      }
    };

    let rafId = 0;
    const onScroll = () => {
      setPeek(null);
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    const onResize = () => {
      setIsMobile(window.innerWidth < 600);
      setPeek(null);
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    const onWindowClick = () => setPeek(null);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("click", onWindowClick);
    update();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("click", onWindowClick);
    };
  }, [count, chosen, mails]);

  const handlePeek = (e, text) => {
    e.stopPropagation();
    const box = e.currentTarget.getBoundingClientRect();
    setPeek({
      text,
      left: Math.min(Math.max(box.left + box.width / 2, 125), window.innerWidth - 125),
      top: Math.max(box.top - 10, 86),
    });
  };

  return (
    <div className="am-landing-track">
      <div className="am-landing-stage" ref={stageRef}>
        <nav className="am-landing-nav">
          <Link to="/" className="font-script text-[28px] font-bold text-[#f5efe0] no-underline">
            AnonMes
          </Link>
          <Link
            to="/signin"
            className="text-sm font-semibold text-[#f5efe0] no-underline transition-opacity hover:opacity-80"
          >
            Sign in
          </Link>
        </nav>

        <div className="am-landing-hero" ref={heroRef}>
          <h1
            className="font-script m-0 mb-4 font-bold text-[#f5efe0]"
            style={{ fontSize: "clamp(38px, 6vw, 66px)", lineHeight: 1.08 }}
          >
            Say it without saying who.
          </h1>
          <p className="m-0 mb-6 text-base leading-relaxed text-[#d8c8bb]">
            Get honest, secret messages from your friends.
          </p>
          <Link to="/signup" className="am-cream-btn">
            Create yours
          </Link>

        </div>

        <div className="am-big-env" ref={bigRef}>
          <div className="am-big-back" />
          <div className="am-big-letter" ref={letterRef}>
            <h2 className="m-0 text-[20px] font-bold leading-[28px]">Psst… a secret for you</h2>
            <p className="mt-0 mb-[14px] text-[15px] leading-[28px] text-[#3b1f28]">
              Someone has something to tell you, without saying who.
            </p>
            <Link
              to="/signup"
              className="am-seal-btn"
              style={{ width: "auto", minHeight: 40, padding: "0 22px", borderRadius: 6 }}
            >
              Create your link
            </Link>
          </div>
          <div className="am-big-front" />
          <div className="am-big-flap" ref={flapRef} />
          <div className="am-big-seal" ref={sealRef} aria-hidden="true">
            ♥
          </div>
        </div>

        {mails.map((m, i) => (
          <button
            key={i}
            type="button"
            ref={(el) => {
              mailRefs.current[i] = el;
            }}
            className="am-landing-mail"
            style={{ visibility: i === chosen ? "hidden" : "visible" }}
            aria-label="Peek at a sample message"
            onClick={(e) => handlePeek(e, m.text)}
          >
            <span />
          </button>
        ))}

        {peek && (
          <div
            className="am-peek-bubble"
            style={{ left: peek.left, top: peek.top }}
            role="status"
          >
            {peek.text}
          </div>
        )}
      </div>
    </div>
  );
}
