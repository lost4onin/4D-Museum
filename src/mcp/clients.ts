/**
 * How to connect each MCP client to the museum's endpoint, with the fewest steps. Every syntax below was checked
 * against the vendor's documentation on 2026-12-08 (the URL sits next to each client); a client whose syntax could not
 * be verified (Windsurf: its docs moved and no longer show the remote-server key) is left out.
 */

export const SERVER_NAME = 'musee-2046';

const b64 = (value: string) => btoa(value);

/** Cursor: `cursor://anysphere.cursor-deeplink/mcp/install?name=…&config=<base64 of the JSON>`. https://cursor.com/docs/mcp/install-links */
export function cursorLink(url: string): string {
  const config = b64(JSON.stringify({ url }));
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=${SERVER_NAME}&config=${encodeURIComponent(config)}`;
}

/** VS Code and VS Code Insiders: `vscode:mcp/install?<url-encoded JSON>`, the Insiders form with its own scheme. https://code.visualstudio.com/docs/copilot/guides/mcp-developer-guide */
export function vscodeLink(url: string, insiders = false): string {
  const payload = encodeURIComponent(JSON.stringify({ name: SERVER_NAME, type: 'http', url }));
  return `${insiders ? 'vscode-insiders' : 'vscode'}:mcp/install?${payload}`;
}

/** LM Studio: `lmstudio://add_mcp?name=…&config=<base64 of the JSON>`. https://lmstudio.ai/docs/app/mcp/deeplink */
export function lmStudioLink(url: string): string {
  return `lmstudio://add_mcp?name=${SERVER_NAME}&config=${encodeURIComponent(b64(JSON.stringify({ url })))}`;
}

/** Claude Code: `claude mcp add --transport http <name> <url>`. https://code.claude.com/docs/en/mcp */
export const claudeCodeCommand = (url: string) => `claude mcp add --transport http ${SERVER_NAME} ${url}`;

/** Codex CLI: `codex mcp add <name> --url <url>` (same server in `~/.codex/config.toml` as `[mcp_servers.<name>] url = …`). https://learn.chatgpt.com/docs/extend/mcp?surface=cli */
export const codexCommand = (url: string) => `codex mcp add ${SERVER_NAME} --url ${url}`;

/** Gemini CLI: `gemini mcp add --transport http <name> <url>`. https://geminicli.com/docs/tools/mcp-server/ */
export const geminiCommand = (url: string) => `gemini mcp add --transport http ${SERVER_NAME} ${url}`;

/** Zed: a remote server is `{ "url": … }` under `context_servers` in settings.json. https://zed.dev/docs/ai/mcp */
export const zedSnippet = (url: string) => JSON.stringify({ context_servers: { [SERVER_NAME]: { url } } }, null, 2);

export interface OneClick {
  id: string;
  name: string;
  href: string;
  doc: string;
}
export interface Command {
  id: string;
  name: string;
  command: string;
  doc: string;
}
export interface Steps {
  id: string;
  name: string;
  steps: string[];
  snippet?: string;
  doc: string;
}

export function oneClickClients(url: string): OneClick[] {
  return [
    { id: 'cursor', name: 'Cursor', href: cursorLink(url), doc: 'https://cursor.com/docs/mcp/install-links' },
    { id: 'vscode', name: 'VS Code', href: vscodeLink(url), doc: 'https://code.visualstudio.com/docs/copilot/guides/mcp-developer-guide' },
    { id: 'vscode-insiders', name: 'VS Code Insiders', href: vscodeLink(url, true), doc: 'https://code.visualstudio.com/docs/copilot/guides/mcp-developer-guide' },
    { id: 'lmstudio', name: 'LM Studio', href: lmStudioLink(url), doc: 'https://lmstudio.ai/docs/app/mcp/deeplink' },
  ];
}

export function commandClients(url: string): Command[] {
  return [
    { id: 'claude-code', name: 'Claude Code', command: claudeCodeCommand(url), doc: 'https://code.claude.com/docs/en/mcp' },
    { id: 'codex', name: 'Codex CLI', command: codexCommand(url), doc: 'https://learn.chatgpt.com/docs/extend/mcp?surface=cli' },
    { id: 'gemini', name: 'Gemini CLI', command: geminiCommand(url), doc: 'https://geminicli.com/docs/tools/mcp-server/' },
  ];
}

export function stepClients(url: string): Steps[] {
  return [
    {
      id: 'claude',
      name: 'Claude (application et web)',
      steps: [
        'Ouvrez Personnaliser, puis Connecteurs.',
        'Cliquez sur « + Ajouter », puis « Ajouter un connecteur personnalisé ».',
        `Collez l’adresse ${url}, validez, choisissez « Sans connexion », puis « Ajouter ».`,
      ],
      doc: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
    },
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      steps: [
        'Sur le web, ouvrez chatgpt.com/plugins, puis le bouton « + » et « Add custom MCP server ».',
        `Donnez un nom, collez ${url} dans « Server URL » et choisissez « No authentication ».`,
        'Validez l’avertissement, créez le plugin, puis installez-le avant de l’utiliser dans une conversation.',
      ],
      doc: 'https://developers.openai.com/api/docs/guides/developer-mode',
    },
    {
      id: 'le-chat',
      name: 'Le Chat (Mistral)',
      steps: [
        'Dans le menu latéral, ouvrez Intelligence, puis Connecteurs, puis « + Add Connector ».',
        `Onglet « Custom MCP Connector » : un nom sans espace (${SERVER_NAME}) et l’adresse ${url}.`,
        'Enregistrez, puis activez le connecteur dans la liste d’outils de chaque conversation.',
      ],
      doc: 'https://help.mistral.ai/en/articles/393572-configuring-a-custom-connector',
    },
    {
      id: 'zed',
      name: 'Zed',
      steps: [
        'Ouvrez Settings, AI, MCP Servers, puis « Add Server » et « Add Remote Server », ou collez ceci dans settings.json :',
      ],
      snippet: zedSnippet(url),
      doc: 'https://zed.dev/docs/ai/mcp',
    },
  ];
}

/** Example requests to try once connected. */
export const EXAMPLE_PROMPTS = [
  'Fais-moi visiter le Musée 2046 : quelles sont les œuvres entre 2016 et 2025 ?',
  'Lis le cartel de l’accord de Paris et explique-moi pourquoi il compte pour 2046.',
  'Quels sont les souvenirs du futur exposés, et lesquels te semblent les plus plausibles ?',
  'Vérifie cette information avec le détecteur : « Un remède miracle guérit tous les cancers en 3 jours, selon des médecins qui veulent rester anonymes. »',
];
