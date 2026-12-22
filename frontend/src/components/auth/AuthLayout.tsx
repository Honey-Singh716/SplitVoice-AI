import { createContext, useContext, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AudioLines } from "lucide-react";
import AuthRibbons from "./AuthRibbons";

/** Shared auth shell: persistent brand panel + two-ribbon canvas on the left,
 *  form outlet on the right. The canvas stays mounted across /login ↔
 *  /register so the animation never restarts. Email is preserved between the
 *  two forms via context; passwords are never shared. */

const EmailCtx = createContext<{ email: string; setEmail: (v: string) => void }>({
  email: "",
  setEmail: () => {},
});
export const useAuthEmail = () => useContext(EmailCtx);

export default function AuthLayout() {
  const [email, setEmail] = useState("");
  const location = useLocation();

  return (
    <EmailCtx.Provider value={{ email, setEmail }}>
      <div className="grid min-h-screen bg-ink-950 md:grid-cols-[52%_48%]">
        {/* Brand panel */}
        <aside className="relative hidden overflow-hidden border-r border-white/5 bg-[#041610] md:grid md:content-center md:py-16">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at 56% 57%, #0c362b, transparent 65%), #041610",
            }}
          />
          <div className="relative z-10 mx-[10%]">
            <Link to="/" className="mb-10 flex items-center gap-2.5 text-xl font-bold tracking-tight">
              <AudioLines className="h-7 w-7 text-accent-400" aria-hidden />
              VoiceSplit AI
            </Link>
            <h1 className="text-5xl font-extrabold leading-[1.08] tracking-tight xl:text-6xl">
              Every voice deserves
              <br />
              <span className="text-accent-300">to be heard.</span>
            </h1>
            <AuthRibbons className="mt-10" />
          </div>
          <Link
            to="/"
            className="absolute right-[9%] top-[6%] z-10 text-sm text-mist-400 transition hover:text-mist-200"
          >
            ← Back to home
          </Link>
        </aside>

        {/* Mobile header */}
        <div className="flex items-center justify-between border-b border-white/5 px-6 py-5 md:hidden">
          <Link to="/" className="flex items-center gap-2 font-bold">
            <AudioLines className="h-5 w-5 text-accent-400" aria-hidden />
            VoiceSplit AI
          </Link>
          <Link to="/" className="text-sm text-mist-400">Back to home</Link>
        </div>
        <div className="px-5 pt-4 md:hidden">
          <AuthRibbons />
        </div>

        {/* Form panel */}
        <main className="relative flex items-center justify-center px-6 py-10 md:px-[7%]">
          <div key={location.pathname} className="auth-fade w-full max-w-[420px]">
            <Outlet />
          </div>
        </main>
      </div>
    </EmailCtx.Provider>
  );
}
