import { Link, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { Menu, X, LogOut } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useUser, useClerk, Show } from "@/lib/auth";
import { myPortal, PORTALS } from "@/lib/portal";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoLockup } from "@/components/logo-mark";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/art", label: "Artworks" },
  { href: "/gallery", label: "Gallery" },
  { href: "/specialty", label: "Specialty Art" },
  { href: "/artists", label: "Artists" },
  { href: "/shop", label: "Shop" },
  { href: "/guides", label: "Articles" },
  { href: "/about", label: "Our Story" },
  { href: "/cart", label: "Cart" },
  { href: "/portals", label: "Portals" },
];

export function TopNav() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [location] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  // Signed in: "Portals" becomes "My Portal", a link to this account's own portal (full name in the tooltip).
  const links: { href: string; label: string; title?: string }[] = user
    ? NAV_LINKS.map((l) => (l.href === "/portals" ? { href: myPortal(user), label: "My Portal", title: PORTALS[myPortal(user)] ?? "My Portal" } : l))
    : NAV_LINKS;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const close = () => setIsOpen(false);

  const handleSignOut = () => {
    signOut({ redirectUrl: "/" });
    close();
  };

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location === href || location.startsWith(href + "/") || location.startsWith(href + "?");
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 w-full z-50 transition-all duration-400 ${
          scrolled
            ? "bg-background/93 backdrop-blur-md border-b border-border/50 py-1.5"
            : "bg-background/70 backdrop-blur-sm py-2"
        }`}
      >
        <div className="container mx-auto px-6 md:px-10 flex items-center justify-between gap-6">
          {/* On the home page the big logo sits in the title block; the bar's logo appears once you scroll. */}
          <Link href="/" aria-label="Maktaba Al-Fann — home"
            className={`flex items-center shrink-0 leading-none group transition-opacity duration-500 ${location === "/" && !scrolled ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
            <LogoLockup className="transition-transform duration-300 group-hover:scale-[1.04]" />
          </Link>

          {/* Full bar from 1280px; below that the menu button (10 links + logo don't fit on one line). */}
          <nav className="hidden xl:flex items-center gap-4 2xl:gap-6">
            {links.map(({ href, label, title }) => (
              <Link
                key={href}
                href={href}
                title={title}
                className={`relative whitespace-nowrap text-[13px] 2xl:text-[14px] font-bold uppercase tracking-[0.08em] font-display transition-colors group ${
                  isActive(href)
                    ? "text-primary"
                    : "text-foreground/80 hover:text-primary"
                }`}
              >
                {label}
                <span
                  className={`absolute -bottom-0.5 left-0 h-px bg-secondary transition-all duration-300 ${
                    isActive(href) ? "w-full" : "w-0 group-hover:w-full"
                  }`}
                />
              </Link>
            ))}
            <Show when="signed-in">
              {/* Icon only, so the signed-in bar (with the portal link) still fits on one line. */}
              <button
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center justify-center w-8 h-8 border border-border/60 text-foreground/70 hover:text-destructive hover:border-destructive/60 transition-colors"
              >
                <LogOut size={14} />
              </button>
            </Show>
            <ThemeToggle />
          </nav>

          <div className="xl:hidden flex items-center gap-3">
            <ThemeToggle />
            <button
              onClick={() => setIsOpen(true)}
              className="text-foreground hover:text-primary transition-colors focus:outline-none"
              aria-label="Open navigation menu"
            >
              <Menu size={22} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-background/97 backdrop-blur-xl flex flex-col overflow-y-auto xl:hidden"
          >
            <div className="flex-shrink-0 container mx-auto px-6 py-5 flex justify-between items-center border-b border-border/30">
              <Link href="/" onClick={close} aria-label="Maktaba Al-Fann — home" className="flex flex-col items-center leading-none">
                <LogoLockup size="lg" />
              </Link>
              <div className="flex items-center gap-3">
                <ThemeToggle />
                <button
                  onClick={close}
                  className="text-foreground hover:text-primary transition-colors focus:outline-none"
                  aria-label="Close menu"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center gap-6 py-10 px-8">
              {links.map(({ href, label, title }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={close}
                  className={`font-display text-3xl transition-colors ${
                    isActive(href)
                      ? "text-primary"
                      : "text-foreground/65 hover:text-secondary"
                  }`}
                >
                  {title ?? label}
                </Link>
              ))}
            </div>

            <div className="flex-shrink-0 flex flex-col items-center gap-4 px-8 py-6 border-t border-border/30">
              <Show when="signed-in">
                <Link href="/account" onClick={close} className="text-xs text-foreground/60 hover:text-secondary truncate max-w-[240px]">
                  {user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? user?.phone} · My account
                </Link>
                <button
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-foreground/50 hover:text-destructive transition-colors"
                >
                  <LogOut size={13} /> Sign Out
                </button>
              </Show>
              <Show when="signed-out">
                <Link
                  href="/sign-in"
                  onClick={close}
                  className="font-display text-xl text-foreground hover:text-secondary transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  onClick={close}
                  className="text-xs uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                >
                  Create Account
                </Link>
              </Show>
            </div>

            <div className="flex-shrink-0 py-5 text-center text-[10px] text-foreground/25 font-sans uppercase tracking-widest">
              Lahore &bull; Dubai &bull; London
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
