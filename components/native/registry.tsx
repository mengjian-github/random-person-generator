import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import RandomCharacterPage from "./RandomCharacterPage";
import CharacterNamePage from "./CharacterNamePage";
import ComparePage from "./ComparePage";
import CharacterProfilePage from "./CharacterProfilePage";
import RandomUsernamePage from "./RandomUsernamePage";
import FakePersonPage from "./FakePersonPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/random-character-generator/": RandomCharacterPage,
  "/character-name-generator/": CharacterNamePage,
  "/compare/": ComparePage,
  "/character-profile-template/": CharacterProfilePage,
  "/random-username-generator/": RandomUsernamePage,
  "/fake-person-generator/": FakePersonPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};

