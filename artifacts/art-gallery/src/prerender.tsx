/**
 * Text that is written in the website's own code, as plain HTML: Terms, Privacy, Delivery & Returns, and the longer text of
 * Paintings and Our Story. vite.config.ts runs this at the end of a build and saves the result next to the
 * site (page-text.json); the server puts it in the page for search engines that don't run scripts.
 */
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { AboutNotes, PaintingsNotes } from "@/components/page-notes";
import DeliveryReturns from "@/pages/delivery-returns";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";

const html = (Page: ComponentType, path: string) =>
  renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}><Router ssrPath={path}><Page /></Router></QueryClientProvider>)
    .replace(/ (class|style)="[^"]*"/g, "").replace(/<\/?(div|header|section)>/g, "");

export const render = () => ({
  "/privacy": html(Privacy, "/privacy"), "/terms": html(Terms, "/terms"),
  "/delivery-returns": html(DeliveryReturns, "/delivery-returns"),
  "/paintings": html(PaintingsNotes, "/paintings"), "/about": html(AboutNotes, "/about"),
});
