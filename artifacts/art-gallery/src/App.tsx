import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Redirect, Router as WouterRouter, useLocation, useSearch } from "wouter";
import { applyPageMeta, SITE_NAME } from "@/lib/seo";
import { readyOnHover } from "@/lib/ready";
import { AuthProvider } from "@/lib/auth";
import { PortalGuard } from "@/lib/portal";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LazyMotion, domAnimation } from "framer-motion";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import ArtCollection from "@/pages/art-collection";
import ArtworkDetail from "@/pages/artwork-detail";
import Artists from "@/pages/artists";
import ArtistProfile from "@/pages/artist-profile";
import Galleries from "@/pages/galleries";
// The pages most visitors open first are above, in the main script. The rest have their own: the server sends it
// along when the visit starts there (api-server/src/lib/page-data.ts), and all are fetched quietly once the first
// page is ready (see below), so moving around the site stays instant.
const cart = () => import("@/pages/cart"), about = () => import("@/pages/about"), shop = () => import("@/pages/shop");
const galleryDetail = () => import("@/pages/gallery-detail"), portals = () => import("@/pages/portals"), auth = () => import("@/pages/auth");
const Cart = lazy(cart);
const About = lazy(about);
const Shop = lazy(shop);
const GalleryDetail = lazy(galleryDetail);
const Portals = lazy(portals);
const SignInPage = lazy(() => auth().then((m) => ({ default: m.SignInPage })));
const SignUpPage = lazy(() => auth().then((m) => ({ default: m.SignUpPage })));
const Privacy = lazy(() => import("@/pages/privacy"));
const Terms = lazy(() => import("@/pages/terms"));
const Sitemap = lazy(() => import("@/pages/sitemap"));
const DeliveryReturns = lazy(() => import("@/pages/delivery-returns"));
const Urdu = lazy(() => import("@/pages/urdu"));
const MuseumPage = lazy(() => import("@/pages/museum"));
const paintings = () => import("@/pages/paintings"), guides = () => import("@/pages/guides");
const Paintings = lazy(paintings);
const paintingCollection = () => import("@/pages/painting-collection"), guideArticle = () => import("@/pages/guide-article");
const PaintingCollection = lazy(paintingCollection);
const Guides = lazy(guides);
const GuideArticle = lazy(guideArticle);
const Admin = lazy(() => import("@/pages/admin"));
const ArtistPortal = lazy(() => import("@/pages/artist-portal"));
const ArtistPortalRegister = lazy(() => import("@/pages/artist-portal-register"));
const ArtistPortalSubmit = lazy(() => import("@/pages/artist-portal-submit"));
const GalleryPortalPage = lazy(() => import("@/pages/gallery-portal-page"));
const CollectorPortal = lazy(() => import("@/pages/collector-portal"));
const StaffConsole = lazy(() => import("@/pages/staff"));
const AccountPage = lazy(() => import("@/pages/account"));
const Toaster = lazy(() => import("@/components/ui/toaster").then((m) => ({ default: m.Toaster })));
import { TopNav } from "@/components/top-nav";
import { SiteFooter } from "@/components/site-footer";
import { ConstructionNotice } from "@/components/construction-notice";

const queryClient = new QueryClient();
// The answers the server sent along with the page (api-server/src/lib/page-data.ts): used as if already asked for.
for (const [key, data] of (window as { __DATA__?: [unknown[], unknown][] }).__DATA__ ?? []) {
  queryClient.setQueryDefaults(key, { staleTime: 20_000 });
  queryClient.setQueryData(key, data);
}

// The pages in the menu, fetched after everything the visitor is looking at.
window.addEventListener("load", () => setTimeout(() => {
  for (const page of [paintings, paintingCollection, guides, guideArticle, cart, about, shop, galleryDetail, portals, auth]) page().catch(() => undefined);
}, 3000), { once: true });
// A page's script that is gone because the site was updated while this tab was open: load the new version.
window.addEventListener("vite:preloadError", (e) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem("maf-reload") ?? 0) < 60_000) return;
    sessionStorage.setItem("maf-reload", String(Date.now()));
  } catch { return; }
  e.preventDefault();
  window.location.reload();
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Private areas (consoles, portals, cart) are kept out of search results. */
const PRIVATE = /^\/(admin|staff|account|cart|museum|portals|collector|artist-portal|gallery-portal|sign-in|sign-up)(\/|$)/;

/** The visit's first page also says which site it came from. */
let firstPage = true;

function Router() {
  const [location] = useLocation();
  useEffect(() => {
    if (PRIVATE.test(location)) applyPageMeta({ title: SITE_NAME, noindex: true });
  }, [location]);
  // Pages get ready when the visitor points at their link.
  useEffect(() => readyOnHover(queryClient), []);
  // Visitor statistics (Admin → Visitors): counted by our own server, without cookies.
  useEffect(() => {
    if (PRIVATE.test(location) && !/^\/(cart|museum)$/.test(location)) return;
    const body = new Blob([JSON.stringify({ path: location, ...(firstPage ? { from: document.referrer } : {}) })], { type: "application/json" });
    firstPage = false;
    // A moment later, so a page that only passes the visitor on isn't counted.
    const t = setTimeout(() => { try { navigator.sendBeacon?.("/api/visit", body); } catch { /* not counted */ } }, 1500);
    return () => clearTimeout(t);
  }, [location]);
  // Every link starts the next page at the top, including links that only change the
  // query string (e.g. /art → /art?artCategory=Paintings). "#section" links scroll to that section instead.
  const search = useSearch();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [location, search]);
  // A link to the page you're already on (logo, "Home" in the footer) doesn't change the
  // address, so the effect above can't see it: scroll up on the click itself.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      // (No defaultPrevented check: the site's own <Link>s always prevent the default to route in-app.)
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== window.location.origin || a.hash) return;
      if (a.pathname === window.location.pathname && a.search === window.location.search) {
        window.scrollTo(0, 0);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />
      <main className="flex-1">
        <Suspense fallback={<div className="min-h-screen" />}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/art" component={ArtCollection} />
          <Route path="/art/:id" component={ArtworkDetail} />
          <Route path="/gallery" component={Galleries} />
          <Route path="/gallery/:slug" component={GalleryDetail} />
          <Route path="/artists" component={Artists} />
          <Route path="/artists/:id" component={ArtistProfile} />
          <Route path="/specialty">{() => <Redirect to="/shop" replace />}</Route>
          <Route path="/shop/:type?" component={Shop} />
          <Route path="/delivery-returns" component={DeliveryReturns} />
          <Route path="/ur/:slug?" component={Urdu} />
          <Route path="/paintings" component={Paintings} />
          <Route path="/paintings/:slug" component={PaintingCollection} />
          <Route path="/guides" component={Guides} />
          <Route path="/guides/:slug" component={GuideArticle} />
          <Route path="/cart" component={Cart} />
          <Route path="/about" component={About} />
          <Route path="/contact">{() => <Redirect to="/about#contact" />}</Route>
          <Route path="/privacy" component={Privacy} />
          <Route path="/terms" component={Terms} />
          <Route path="/sitemap" component={Sitemap} />
          <Route path="/admin/login">{() => <Redirect to="/admin" />}</Route>
          <Route path="/admin" component={Admin} />
          <Route path="/staff" component={StaffConsole} />
          <Route path="/museum" component={MuseumPage} />
          <Route path="/account" component={AccountPage} />
          <Route path="/portals" component={Portals} />
          <Route path="/collector">{() => <PortalGuard><CollectorPortal /></PortalGuard>}</Route>
          <Route path="/artist-portal/register">{() => <PortalGuard><ArtistPortalRegister /></PortalGuard>}</Route>
          <Route path="/artist-portal/submit">{() => <PortalGuard><ArtistPortalSubmit /></PortalGuard>}</Route>
          <Route path="/artist-portal">{() => <PortalGuard><ArtistPortal /></PortalGuard>}</Route>
          <Route path="/gallery-portal">{() => <PortalGuard><GalleryPortalPage /></PortalGuard>}</Route>
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          <Route component={NotFound} />
        </Switch>
        </Suspense>
      </main>
      <SiteFooter />
      <ConstructionNotice />
    </div>
  );
}

function Providers() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/* strict: use "m" from framer-motion (import { m as motion }), the full "motion" is much heavier. */}
        <LazyMotion features={domAnimation} strict>
          <Router />
        </LazyMotion>
        <Suspense fallback={null}><Toaster /></Suspense>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <Providers />
    </WouterRouter>
  );
}

export default App;
