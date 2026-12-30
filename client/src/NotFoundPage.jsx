import { Link } from "react-router-dom";

export default function NotFound({ message }) {
  return (
    <div className="am-wine-bg flex min-h-dvh flex-col items-center justify-center gap-5 px-4 py-8 text-[#f5efe0]">
      <Link
        to="/"
        className="font-script text-[40px] leading-none font-bold text-[#f5efe0] no-underline"
      >
        AnonMes
      </Link>

      <main className="am-paper-card w-full max-w-[400px] p-8 text-center">
        <div
          className="am-wax-seal mx-auto mb-5 h-20 w-20 text-[22px] font-bold"
          aria-hidden="true"
        >
          404
        </div>
        <h1 className="m-0 mb-2 text-[22px] font-bold text-[#3b1f28]">
          {message ? "Envelope not found" : "Page not found"}
        </h1>
        <p className="m-0 mb-6 text-sm leading-relaxed text-[#8a6f6f]">
          {message || "This link may have expired, moved, or never existed."}
        </p>
        <Link to="/" className="am-seal-btn">
          Back to AnonMes
        </Link>
      </main>
    </div>
  );
}
