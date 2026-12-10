import type { Metadata } from 'next';
import { fr } from '@/lib/fr';
import { MCP_URL } from '@/lib/site';
import { DiamondDivider } from '@/ui/icons';
import { SiteFooter } from '@/ui/chrome/SiteFooter';
import { VisiteHeader } from '@/ui/visite/VisiteHeader';

export const metadata: Metadata = {
  title: 'Pour les IA : MCP, Musée 2046',
  description: 'Connectez une IA au Musée 2046 avec le protocole MCP : lister les œuvres et lire leurs cartels.',
};

const TOOLS = [
  {
    name: 'analyze_text',
    what: 'Passe un texte au Détecteur de vérité : score de fiabilité de 0 à 100, six critères pondérés, passages cités, incertitudes et conseils pour vérifier.',
  },
  {
    name: 'list_exhibits',
    what: 'Liste les œuvres dans l’ordre du temps, avec un filtre par années (fromYear, toYear) ou les seuls souvenirs du futur (futureOnly).',
  },
  {
    name: 'get_exhibit',
    what: 'Renvoie le cartel complet d’une œuvre : année, lieu, personnes, histoire, pourquoi elle compte pour 2046, sources.',
  },
];

const PROMPTS = [
  'Fais-moi visiter le Musée 2046 : quelles sont les œuvres entre 2016 et 2025 ?',
  'Lis le cartel de l’Accord de Paris et explique-moi pourquoi il compte pour 2046.',
  'Quels sont les souvenirs du futur exposés, et lesquels te semblent les plus plausibles ?',
];

const remote = { mcpServers: { 'musee-2046': { command: 'npx', args: ['-y', 'mcp-remote', MCP_URL] } } };
const direct = { mcpServers: { 'musee-2046': { url: MCP_URL } } };
const vscode = { servers: { 'musee-2046': { type: 'http', url: MCP_URL } } };

const json = (value: unknown) => JSON.stringify(value, null, 2);

/** How an AI visits the museum: the MCP endpoint, client set-up, tools and example prompts. */
export default function McpPage() {
  return (
    <div className="visite">
      <VisiteHeader />
      <main id="contenu" className="visite__main">
        <div className="visite__intro">
          <span className="visite__kicker">Pour les IA · Model Context Protocol</span>
          <h1 className="visite__title">Le musée, côté machines</h1>
          <DiamondDivider />
          <p className="visite__lead">
            Le Musée 2046 parle aussi aux intelligences artificielles. Branchez votre assistant sur notre serveur MCP : il
            pourra parcourir les mêmes œuvres que vous, lire leurs cartels et vous les raconter.
          </p>
        </div>

        <section aria-labelledby="endpoint" className="visite__period">
          <div className="visite__period-head">
            <h2 id="endpoint" className="visite__period-title">
              Le point d’entrée
            </h2>
            <span className="visite__period-name">STREAMABLE HTTP</span>
          </div>
          <p className="mcp__url">
            <code>{MCP_URL}</code>
          </p>
          <p className="visite__note">
            Sans compte ni clé : les outils de lecture sont ouverts. Chaque entrée est validée (types, longueurs, formats).
          </p>
        </section>

        <section aria-labelledby="clients" className="visite__period">
          <div className="visite__period-head">
            <h2 id="clients" className="visite__period-title">
              Brancher votre IA
            </h2>
            <span className="visite__period-name">CONFIGURATION</span>
          </div>
          <div className="mcp__configs">
            <article className="visite__item">
              <h3 className="visite__item-title">Claude Desktop</h3>
              <p className="visite__summary">
                Dans <code>claude_desktop_config.json</code>, via le pont <code>mcp-remote</code> :
              </p>
              <pre className="mcp__code">{json(remote)}</pre>
            </article>
            <article className="visite__item">
              <h3 className="visite__item-title">Cursor</h3>
              <p className="visite__summary">
                Dans <code>.cursor/mcp.json</code> :
              </p>
              <pre className="mcp__code">{json(direct)}</pre>
            </article>
            <article className="visite__item">
              <h3 className="visite__item-title">VS Code</h3>
              <p className="visite__summary">
                Dans <code>.vscode/mcp.json</code> :
              </p>
              <pre className="mcp__code">{json(vscode)}</pre>
            </article>
          </div>
        </section>

        <section aria-labelledby="tools" className="visite__period">
          <div className="visite__period-head">
            <h2 id="tools" className="visite__period-title">
              Les outils
            </h2>
            <span className="visite__period-name">SANS COMPTE</span>
          </div>
          <ul className="visite__grid">
            {TOOLS.map((t) => (
              <li key={t.name}>
                <article className="visite__item">
                  <h3 className="visite__item-title">
                    <code>{t.name}</code>
                  </h3>
                  <p className="visite__summary">{t.what}</p>
                </article>
              </li>
            ))}
          </ul>
          <p className="visite__note">
            Les passages cités par analyze_text viennent du texte analysé : ils reviennent étiquetés comme données non fiables.
          </p>
        </section>

        <section aria-labelledby="prompts" className="visite__period">
          <div className="visite__period-head">
            <h2 id="prompts" className="visite__period-title">
              À essayer
            </h2>
            <span className="visite__period-name">EXEMPLES DE DEMANDES</span>
          </div>
          <ul className="mcp__prompts">
            {PROMPTS.map((p) => (
              <li key={p}>{fr(`« ${p} »`)}</li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
