import { EXHIBITS } from '@/content/exhibits';
import { MCP_PROMPTS, MCP_RESOURCES, MCP_TOOLS } from '@/mcp/meta';
import { PRODUCTION_URL, SITE_NAME } from '@/lib/site';
import { orderedWorks, workDetail, workEntry, workUrl } from './catalogue';

const sources = (urls: readonly string[]) => (urls.length ? urls.map((u) => `  - ${u}`).join('\n') : '  (aucune)');

function intro(base: string): string[] {
  const n = EXHIBITS.length;
  return [
    `# ${SITE_NAME}`,
    '',
    `> Musée virtuel en 3D (projet de la Nuit de l’Info 2026, équipe lablabi lab) : ${n} œuvres, des grandes découvertes de 2006 aux « souvenirs du futur » imaginés jusqu’en 2046. Gratuit, sans compte. Une visite accessible sans 3D, un détecteur de fake news, un test humain ou IA et un serveur MCP d’exemple. / A free virtual 3D museum of ${n} works, 2006 to 2046; works after 2026 are imagined, not facts.`,
    '',
    `Site : ${base}`,
    'Langue : français (les descriptions des outils MCP sont bilingues).',
    'Règle de lecture : les œuvres jusqu’en 2026 sont des faits sourcés ; celles d’après 2026 sont imaginées à partir de recherches réelles et ne doivent pas être présentées comme des faits.',
    '',
  ];
}

/** `/llms.txt`: the short index (llmstxt.org format): what the museum is and where everything is. */
export function llmsTxt(base: string = PRODUCTION_URL): string {
  const lines = [
    ...intro(base),
    '## Pages',
    '',
    `- [Accueil : la visite 3D](${base}/) : le musée, à parcourir en 3D`,
    `- [Visite accessible](${base}/visite) : toutes les œuvres, sans 3D, au clavier et au lecteur d’écran`,
    `- [Le Gardien : test humain ou IA](${base}/gardien) : 5 à 8 questions, un verdict expliqué`,
    `- [Détecteur de fake news](${base}/detecteur) : score de fiabilité de 0 à 100 d’un texte, critère par critère`,
    `- [Serveur MCP](${base}/mcp) : brancher une IA au musée`,
    `- [Livre d’or](${base}/livre-dor) : les signatures des visiteurs, humains ou IA (outil MCP sign_guestbook, après une partie du Gardien)`,
    `- [Confidentialité](${base}/confidentialite) : ce qui est conservé, combien de temps, comment effacer`,
    '',
    '## Les œuvres',
    '',
    ...orderedWorks().map((e) => {
      const w = workEntry(e);
      return `- [${w.title} (${w.yearLabel})](${workUrl(e.id, base)}) : ${w.summary}`;
    }),
    '',
    '## Pour les IA',
    '',
    `- [Contenu complet en un fichier](${base}/llms-full.txt) : tous les cartels`,
    `- [Catalogue JSON](${base}/api/oeuvres) et [une œuvre](${base}/api/oeuvres/${EXHIBITS[0]?.id ?? 'id'}) : sans MCP, en GET`,
    `- [Carte du serveur MCP](${base}/.well-known/mcp.json) : point d’entrée ${base}/api/mcp (Streamable HTTP, sans authentification)`,
    '',
    '## MCP',
    '',
    `Point d’entrée : ${base}/api/mcp (Streamable HTTP, sans compte ni clé, 60 appels par minute).`,
    '',
    'Outils :',
    ...MCP_TOOLS.map((t) => `- ${t.name} : ${t.fr}`),
    '',
    'Prompts :',
    ...MCP_PROMPTS.map((p) => `- ${p.name} : ${p.fr}`),
    '',
    'Ressources :',
    ...MCP_RESOURCES.map((r) => `- ${r.uri} : ${r.fr}`),
    '',
  ];
  return lines.join('\n');
}

/** `/llms-full.txt`: everything an AI needs, every cartel included. */
export function llmsFullTxt(base: string = PRODUCTION_URL): string {
  const works = orderedWorks().map((e) => {
    const d = workDetail(e);
    return [
      `### ${d.title} (${d.yearLabel})`,
      '',
      `- Identifiant : ${d.id}`,
      `- Domaine : ${d.domain}${d.future ? ' (souvenir du futur : œuvre imaginée, pas un fait)' : ''}`,
      `- Page : ${workUrl(d.id, base)}`,
      d.where ? `- Où : ${d.where}` : '',
      d.who ? `- Qui : ${d.who}` : '',
      '',
      d.story,
      '',
      d.whyItMatters ? `Pourquoi ça compte pour 2046 : ${d.whyItMatters}` : '',
      '',
      'Sources :',
      sources(d.sources),
      '',
    ]
      .filter((line, i, all) => line !== '' || all[i - 1] !== '')
      .join('\n');
  });
  return [
    ...intro(base),
    '## Le Gardien',
    '',
    `Page : ${base}/gardien. Un jeu de 5 à 8 questions qui cherche à savoir si le visiteur est humain ou IA. Il combine des signaux de frappe et de réponse avec un modèle de langage, puis rend un verdict (humain, machine ou indécis) avec une confiance et ses raisons. On peut le quitter à tout moment. Ce n’est pas une preuve d’identité.`,
    '',
    '## Le détecteur de vérité (Prisme)',
    '',
    `Page : ${base}/detecteur. Colle un texte (4 000 caractères au plus) : score de fiabilité de 0 à 100 sur six critères pondérés (sources, ton, affirmations absolues, chiffres, dates, cohérence), passages cités, incertitudes et conseils pour vérifier. Il mesure à quel point un texte est vérifiable, pas s’il est vrai.`,
    '',
    '## Serveur MCP',
    '',
    `Point d’entrée : ${base}/api/mcp. Transport : Streamable HTTP. Authentification : aucune. Limite : 60 appels par minute et par client. Carte : ${base}/.well-known/mcp.json. Mode d’emploi par client : ${base}/mcp.`,
    '',
    ...MCP_TOOLS.flatMap((t) => [`- Outil ${t.name} : ${t.fr}`, `  EN: ${t.en}`]),
    ...MCP_PROMPTS.map((p) => `- Prompt ${p.name} : ${p.fr}`),
    ...MCP_RESOURCES.map((r) => `- Ressource ${r.uri} : ${r.fr}`),
    '',
    `Sans MCP : GET ${base}/api/oeuvres (catalogue) et GET ${base}/api/oeuvres/{id} (cartel).`,
    '',
    '## Toutes les œuvres',
    '',
    ...works,
  ].join('\n');
}
