import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { type AdminSummary, type Count, EXPORT_TABLES, getRepository, type RecentInput } from '@/server/db';
import { ADMIN_COOKIE, adminAccess } from '@/server/telemetry/admin';

/**
 * /admin: what visitors left in the museum. 404 unless ADMIN_TOKEN is set; then a token form,
 * then the counts, distributions and last 50 inputs. Stored text is untrusted: it is only ever
 * rendered as React text (escaped), never as HTML.
 */

export const metadata: Metadata = {
  title: 'Administration, Musée 2046',
  robots: { index: false, follow: false, nocache: true },
};

// Rendered per request (token check, live data): no static shell to prerender.
export const instant = false;

const VERDICTS: Record<string, { icon: string; label: string }> = {
  human: { icon: '✓', label: 'Humain certifié' },
  machine: { icon: '✕', label: 'Machine suspectée' },
  unknown: { icon: '?', label: 'Indéterminé' },
};

const BANDS: Record<string, { icon: string; label: string }> = {
  fiable: { icon: '✓', label: 'Fiable' },
  douteux: { icon: '~', label: 'Douteux' },
  trompeur: { icon: '✕', label: 'Trompeur' },
  incertain: { icon: '?', label: 'Incertain' },
};

const TABLE_LABELS: Record<(typeof EXPORT_TABLES)[number], string> = {
  visitors: 'Visiteurs',
  events: 'Événements',
  guard_turns: 'Réponses au Gardien',
  detector_runs: 'Analyses du Détecteur',
  mcp_calls: 'Appels MCP',
  achievements: 'Succès',
};

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' });

function Distribution({ title, rows, labels }: { title: string; rows: Count[]; labels?: Record<string, { icon: string; label: string }> }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return (
    <section className="admin__card" aria-label={title}>
      <h2 className="admin__h2">{title}</h2>
      {rows.length === 0 ? (
        <p className="admin__muted">Rien pour l’instant.</p>
      ) : (
        <ul className="admin__bars">
          {rows.map((row) => {
            const known = labels?.[row.key.toLowerCase()];
            const share = total ? Math.round((row.count / total) * 100) : 0;
            return (
              <li key={row.key} className="admin__bar">
                <span className="admin__bar-label">
                  {known && <span aria-hidden="true">{known.icon} </span>}
                  {known?.label ?? row.key}
                </span>
                <span className="admin__bar-track" aria-hidden="true">
                  <span className="admin__bar-fill" style={{ width: `${share}%` }} />
                </span>
                <span className="admin__bar-value">
                  {row.count} ({share} %)
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Login({ error }: { error?: string }) {
  return (
    <main id="contenu" className="admin admin--login">
      <h1 className="admin__title">Administration</h1>
      <form method="post" action="/api/admin/session" className="admin__login">
        <label htmlFor="admin-token">Jeton d’administration</label>
        <input id="admin-token" name="token" type="password" autoComplete="off" required />
        <button type="submit" className="admin__button">
          Entrer
        </button>
        {error && (
          <p className="admin__error" role="alert">
            {error === 'trop' ? 'Trop d’essais. Réessayez dans un quart d’heure.' : 'Jeton refusé.'}
          </p>
        )}
      </form>
    </main>
  );
}

function Inputs({ inputs }: { inputs: RecentInput[] }) {
  if (inputs.length === 0) return <p className="admin__muted">Aucun texte conservé.</p>;
  return (
    <ol className="admin__inputs">
      {inputs.map((input, index) => (
        <li key={`${input.at}-${index}`} className="admin__input">
          <p className="admin__input-meta">
            <span>{input.kind === 'guard' ? 'Gardien' : 'Détecteur'}</span>
            <span>{dateFormat.format(new Date(input.at))}</span>
            {input.detail && <span>{input.detail}</span>}
            {input.visitorId && <span className="admin__mono">{input.visitorId.slice(0, 8)}</span>}
          </p>
          <p className="admin__input-text">{input.text}</p>
        </li>
      ))}
    </ol>
  );
}

function Dashboard({ summary, inputs, purge }: { summary: AdminSummary; inputs: RecentInput[]; purge?: string }) {
  const c = summary.counts;
  const figures: [string, number][] = [
    ['Visiteurs', c.visitors],
    ['Événements', c.events],
    ['Parties du Gardien', c.guardGames],
    ['Réponses au Gardien', c.guardTurns],
    ['Analyses du Détecteur', c.detectorRuns],
    ['Appels MCP', c.mcpCalls],
    ['Succès débloqués', c.achievements],
  ];
  const purged = purge?.split('-').map(Number);
  return (
    <main id="contenu" className="admin">
      <header className="admin__head">
        <h1 className="admin__title">Administration</h1>
        <p className="admin__muted">Stockage : {summary.kind}</p>
        <form method="post" action="/api/admin/session">
          <input type="hidden" name="action" value="logout" />
          <button type="submit" className="admin__button admin__button--quiet">
            Se déconnecter
          </button>
        </form>
      </header>

      <dl className="admin__figures">
        {figures.map(([label, value]) => (
          <div key={label} className="admin__figure">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="admin__grid">
        <Distribution title="Verdicts du Gardien" rows={summary.verdicts} labels={VERDICTS} />
        <Distribution title="Catégories du Détecteur" rows={summary.bands} labels={BANDS} />
        <Distribution title="Événements les plus fréquents" rows={summary.eventTypes} />
        <Distribution title="Outils MCP" rows={summary.mcpTools} />
        <Distribution title="Succès" rows={summary.achievements} />
      </div>

      <section className="admin__card" aria-labelledby="derniers">
        <h2 id="derniers" className="admin__h2">
          Les 50 dernières saisies
        </h2>
        <Inputs inputs={inputs} />
      </section>

      <section className="admin__card" aria-labelledby="export">
        <h2 id="export" className="admin__h2">
          Exporter
        </h2>
        <ul className="admin__exports">
          {EXPORT_TABLES.map((table) => (
            <li key={table}>
              <span>{TABLE_LABELS[table]}</span>
              <a href={`/api/admin/export?table=${table}&format=csv`}>CSV</a>
              <a href={`/api/admin/export?table=${table}&format=json`}>JSON</a>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin__card" aria-labelledby="purge">
        <h2 id="purge" className="admin__h2">
          Conservation
        </h2>
        <p>Textes effacés après 90 jours, empreintes IP après 7 jours, lignes après 13 mois. La purge passe aussi d’elle-même.</p>
        <form method="post" action="/api/admin/purge">
          <button type="submit" className="admin__button">
            Purger maintenant
          </button>
        </form>
        {purged && purged.length === 3 && (
          <p role="status">
            Purge faite : {purged[0]} textes, {purged[1]} empreintes IP, {purged[2]} lignes.
          </p>
        )}
      </section>
    </main>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [headerList, cookieStore, params] = await Promise.all([headers(), cookies(), searchParams]);
  const access = adminAccess({ headers: headerList, cookie: cookieStore.get(ADMIN_COOKIE)?.value ?? null });
  if (access === 'disabled') notFound();

  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  if (access === 'denied') return <Login error={one(params.erreur)} />;

  const repo = getRepository();
  try {
    const [summary, inputs] = await Promise.all([repo.summary(), repo.recentInputs(50)]);
    return <Dashboard summary={summary} inputs={inputs} purge={one(params.purge)} />;
  } catch {
    return (
      <main id="contenu" className="admin">
        <h1 className="admin__title">Administration</h1>
        <p role="alert">La base de données ne répond pas. Réessayez dans un instant.</p>
      </main>
    );
  }
}
