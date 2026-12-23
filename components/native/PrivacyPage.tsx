import privacy from "@/content/privacy.json";
import LegalDoc from "./LegalDoc";

export default function PrivacyPage() {
  return <LegalDoc doc={privacy} route="/privacy/" />;
}
