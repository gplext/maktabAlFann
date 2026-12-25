/**
 * The Terms and Privacy pages as plain HTML. vite.config.ts runs this at the end of a build and saves the
 * result next to the site (legal.json); the server puts it in the page for search engines that don't run
 * scripts. The words stay in one place: the pages themselves.
 */
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";

const html = (Page: ComponentType, path: string) =>
  renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}><Router ssrPath={path}><Page /></Router></QueryClientProvider>)
    .replace(/ (class|style)="[^"]*"/g, "").replace(/<\/?(div|header|section)>/g, "");

export const render = () => ({ "/privacy": html(Privacy, "/privacy"), "/terms": html(Terms, "/terms") });
