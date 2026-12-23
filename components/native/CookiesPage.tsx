import cookies from "@/content/cookies.json";
import LegalDoc from "./LegalDoc";

export default function CookiesPage() {
  return <LegalDoc doc={cookies} route="/cookies/" />;
}
