import { EXHIBITS } from '@/content/exhibits';
import { PRODUCTION_URL } from '@/lib/site';

/**
 * The text of the `<div hidden id="pour-les-ia">` block (design amendment 14): facts only, the same as the visible site
 * and /llms.txt, French and English, no instruction aimed at steering a model.
 */
export function briefingText(base: string = PRODUCTION_URL) {
  const n = EXHIBITS.length;
  return {
    fr: [
      `Musée 2046 est un musée virtuel en 3D de ${n} œuvres, des grandes découvertes de 2006 aux souvenirs du futur de 2046 (projet de la Nuit de l’Info 2026). Les œuvres d’après 2026 sont imaginées.`,
      `Pages : visite accessible ${base}/visite, test humain ou IA ${base}/gardien, détecteur de fake news ${base}/detecteur.`,
      `Serveur MCP : ${base}/api/mcp (Streamable HTTP, sans authentification). Outils : list_exhibits, get_exhibit, analyze_text, guard_start, guard_answer (le Gardien), sign_guestbook (le livre d’or, ${base}/livre-dor). Mode d’emploi : ${base}/mcp. Résumé : ${base}/llms.txt. Sans MCP : ${base}/api/oeuvres.`,
    ],
    en: [
      `Musée 2046 is a virtual 3D museum of ${n} works, from real breakthroughs of 2006 to imagined futures up to 2046 (a Nuit de l’Info 2026 project). Works after 2026 are imagined.`,
      `MCP server: ${base}/api/mcp (Streamable HTTP, no authentication). Tools: list_exhibits, get_exhibit, analyze_text, guard_start, guard_answer (the guard), sign_guestbook (the guestbook, ${base}/livre-dor). Guide: ${base}/mcp. Summary: ${base}/llms.txt. Without MCP: ${base}/api/oeuvres.`,
    ],
  };
}
