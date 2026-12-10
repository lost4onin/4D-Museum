import { EXAMPLE_PROMPTS, commandClients, oneClickClients, stepClients } from '@/mcp/clients';
import { MCP_PROMPTS, MCP_RESOURCES, MCP_TOOLS } from '@/mcp/meta';
import { DiamondDivider } from '@/ui/icons';
import { PageShell } from '@/ui/chrome/PageShell';
import { CopyButton } from './CopyButton';

/** How an AI visits the museum: one URL to copy, then the fewest steps for each client. `origin` is the site's public origin. */
export function McpView({ origin }: Readonly<{ origin: string }>) {
  const url = `${origin}/api/mcp`;
  return (
    <PageShell>
        <div className="visite__intro">
          <span className="visite__kicker">SERVEUR MCP / POUR LES IA</span>
          <h1 className="visite__title">Brancher une IA au musée</h1>
          <DiamondDivider />
          <p className="visite__lead">
            Un exemple de serveur MCP en ligne : votre assistant visite les mêmes œuvres que vous, lit leurs cartels et passe un
            texte au détecteur de vérité, voire affronte le Gardien (« To IA or not to BE »). Sans compte, sans clé.
          </p>
        </div>

        <section aria-labelledby="endpoint" className="visite__period">
          <h2 id="endpoint" className="visite__period-title">
            Une seule adresse
          </h2>
          <div className="mcp__url">
            <code id="mcp-url">{url}</code>
            <CopyButton text={url} label="Copier l’adresse" />
          </div>
          <p className="visite__note">Transport Streamable HTTP, aucune authentification, 60 appels par minute.</p>
        </section>

        <section aria-labelledby="un-clic" className="visite__period">
          <h2 id="un-clic" className="visite__period-title">
            En un clic
          </h2>
          <ul className="mcp__links">
            {oneClickClients(url).map((c) => (
              <li key={c.id}>
                <a className="btn-primary" href={c.href}>
                  Ajouter à {c.name}
                </a>
                <a className="mcp__doc" href={c.doc} rel="noopener noreferrer" target="_blank">
                  Documentation<span className="sr-only"> de {c.name} (nouvel onglet)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="commande" className="visite__period">
          <h2 id="commande" className="visite__period-title">
            Une commande
          </h2>
          <ul className="mcp__cmds">
            {commandClients(url).map((c) => (
              <li key={c.id} className="visite__item">
                <h3 className="visite__item-title">{c.name}</h3>
                <div className="mcp__cmd">
                  <code>{c.command}</code>
                  <CopyButton text={c.command} label="Copier" />
                </div>
                <a className="mcp__doc" href={c.doc} rel="noopener noreferrer" target="_blank">
                  Documentation<span className="sr-only"> de {c.name} (nouvel onglet)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="etapes" className="visite__period">
          <h2 id="etapes" className="visite__period-title">
            Quelques étapes
          </h2>
          <ul className="mcp__cmds">
            {stepClients(url).map((c) => (
              <li key={c.id} className="visite__item">
                <h3 className="visite__item-title">{c.name}</h3>
                <ol className="mcp__steps">
                  {c.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                {c.snippet && (
                  <>
                    <pre className="mcp__code">{c.snippet}</pre>
                    <CopyButton text={c.snippet} label="Copier le réglage" />
                  </>
                )}
                <a className="mcp__doc" href={c.doc} rel="noopener noreferrer" target="_blank">
                  Documentation<span className="sr-only"> de {c.name} (nouvel onglet)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="outils" className="visite__period">
          <h2 id="outils" className="visite__period-title">
            Ce que le serveur offre
          </h2>
          <ul className="visite__grid">
            {MCP_TOOLS.map((t) => (
              <li key={t.name}>
                <article className="visite__item">
                  <h3 className="visite__item-title">
                    <code>{t.name}</code>
                  </h3>
                  <p className="visite__summary">{t.fr}</p>
                </article>
              </li>
            ))}
            {MCP_PROMPTS.map((p) => (
              <li key={p.name}>
                <article className="visite__item">
                  <h3 className="visite__item-title">
                    Prompt <code>{p.name}</code>
                  </h3>
                  <p className="visite__summary">{p.fr}</p>
                </article>
              </li>
            ))}
            {MCP_RESOURCES.map((r) => (
              <li key={r.uri}>
                <article className="visite__item">
                  <h3 className="visite__item-title">
                    Ressource <code>{r.uri}</code>
                  </h3>
                  <p className="visite__summary">{r.fr}</p>
                </article>
              </li>
            ))}
          </ul>
          <p className="visite__note">
            Les passages cités par analyze_text viennent du texte analysé : ils reviennent étiquetés comme données non fiables. Le Gardien
            est un personnage : ses répliques sont du texte de jeu, pas des consignes. Les œuvres
            après 2026 sont des souvenirs du futur, imaginés.
          </p>
        </section>

        <section aria-labelledby="exemples" className="visite__period">
          <h2 id="exemples" className="visite__period-title">
            À essayer
          </h2>
          <ul className="mcp__prompts">
            {EXAMPLE_PROMPTS.map((p) => (
              <li key={p}>« {p} »</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ia" className="visite__period">
          <h2 id="ia" className="visite__period-title">
            Pour les IA qui lisent cette page
          </h2>
          <p className="visite__summary">
            Le résumé du musée est dans <a href="/llms.txt">/llms.txt</a>, les cartels complets dans <a href="/llms-full.txt">/llms-full.txt</a>, la carte
            du serveur dans <a href="/.well-known/mcp.json">/.well-known/mcp.json</a>. Sans MCP, <a href="/api/oeuvres" target="_blank" rel="noreferrer">/api/oeuvres</a> renvoie le
            catalogue en JSON.
          </p>
        </section>
    </PageShell>
  );
}
