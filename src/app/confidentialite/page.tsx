import type { Metadata } from 'next';
import Link from 'next/link';
import { fixedPageMetadata } from '@/lib/seo/pages';
import { BRAND } from '@/content/brand';
import { DiamondDivider } from '@/ui/icons';
import { SiteFooter } from '@/ui/chrome/SiteFooter';
import { VisiteHeader } from '@/ui/visite/VisiteHeader';
import { PrivacyControls } from './PrivacyControls';

export const metadata: Metadata = fixedPageMetadata('/confidentialite');

const REPO_URL = 'https://github.com/lost4onin/4D-Museum';

const STORED = [
  {
    what: 'Votre signature du livre d’or',
    detail:
      'Si vous signez le livre d’or, votre nom ou pseudonyme et votre message sont conservés puis, après relecture, affichés publiquement sur la page Livre d’or avec le verdict de votre pass. C’est un geste volontaire, possible même si vous avez refusé la conservation de vos données ; vous pouvez demander le retrait d’une signature.',
  },
  {
    what: 'Un identifiant de visite anonyme',
    detail:
      'Un numéro tiré au hasard par votre navigateur et gardé dans son stockage local. Il ne dit rien de vous ni de votre appareil ; il sert à relier les étapes d’une même visite et à tout effacer si vous le demandez.',
  },
  {
    what: 'Votre parcours dans le musée',
    detail:
      'Les œuvres ouvertes, les voyages sur la frise, les pages vues, les succès débloqués, la langue du navigateur et le type d’écran (tactile ou non).',
  },
  {
    what: 'Vos réponses au Gardien',
    detail:
      'Le texte de chaque réponse, les signaux de saisie (rythme de frappe, collages, corrections), les scores, le verdict et le temps de réponse du modèle.',
  },
  {
    what: 'Les textes soumis au Détecteur de vérité',
    detail: 'Le texte, sa longueur, une empreinte (SHA-256) et le résultat : score, catégorie, confiance.',
  },
  {
    what: 'Les appels des IA au serveur MCP',
    detail: 'L’outil appelé, le nom du logiciel client et la taille des arguments, jamais leur contenu.',
  },
  {
    what: 'Votre adresse IP ? Jamais en clair',
    detail:
      'Seulement une empreinte chiffrée (HMAC) de la partie réseau de l’adresse, dont la clé change chaque jour : impossible de retrouver l’adresse, et impossible de relier deux journées. Elle sert uniquement à freiner les abus.',
  },
];

const RETENTION = [
  { what: 'Textes (réponses au Gardien, textes du Détecteur)', how: '90 jours, puis effacés automatiquement' },
  { what: 'Empreintes d’adresse IP', how: '7 jours' },
  { what: 'Parcours, scores, verdicts et statistiques sans texte', how: '13 mois' },
];

/** /confidentialite: the privacy notice, in plain French, with the visitor's own controls. */
export default function PrivacyPage() {
  return (
    <div className="visite">
      <VisiteHeader />
      <main id="contenu" className="visite__main privacy">
        <div className="visite__intro">
          <span className="visite__kicker">VOS DONNÉES</span>
          <h1 className="visite__title">Confidentialité</h1>
          <DiamondDivider />
          <p className="visite__lead">
            Le musée garde une trace de ce que vous y faites et de ce que vous y écrivez, pour rendre le Gardien et le
            Détecteur de vérité plus justes. Voici tout ce qui est conservé, pourquoi, combien de temps, et comment dire
            non.
          </p>
        </div>

        <section aria-labelledby="choix" className="privacy__section privacy__section--choices">
          <h2 id="choix" className="privacy__title">
            Vos choix
          </h2>
          <p>
            Ces réglages sont gardés dans ce navigateur, sans cookie. Si vous refusez, le musée fonctionne exactement
            pareil : simplement, il ne garde plus vos textes, votre parcours ni votre identifiant de visite. Voici
            exactement ce qui reste, sans lien avec vous : le score, le verdict, la catégorie, la longueur du texte et
            le temps de réponse ; une empreinte du texte du Détecteur, calculée avec une clé qui change chaque jour
            (elle montre seulement que deux textes du même jour étaient identiques, jamais lesquels) ; et
            l’empreinte d’adresse IP décrite plus bas (7 jours). Aucune empreinte de vos réponses au Gardien n’est
            gardée.
          </p>
          <PrivacyControls />
        </section>

        <section aria-labelledby="quoi" className="privacy__section">
          <h2 id="quoi" className="privacy__title">
            Ce que nous conservons
          </h2>
          <dl className="privacy__list">
            {STORED.map((item) => (
              <div key={item.what} className="privacy__item">
                <dt>{item.what}</dt>
                <dd>{item.detail}</dd>
              </div>
            ))}
          </dl>
          <p>
            Avant d’être enregistrés, les textes sont nettoyés : adresses e-mail, numéros de téléphone, IBAN et
            paramètres des liens sont remplacés. Évitez quand même d’y écrire des informations personnelles.
          </p>
        </section>

        <section aria-labelledby="pourquoi" className="privacy__section">
          <h2 id="pourquoi" className="privacy__title">
            Pourquoi
          </h2>
          <ul className="privacy__bullets">
            <li>Améliorer le Gardien et le Détecteur : voir où ils se trompent, et les corriger.</li>
            <li>Mesurer la fréquentation : quelles œuvres sont ouvertes, quels succès sont trouvés.</li>
            <li>Protéger le site contre les abus (envois en rafale, tentatives de manipulation).</li>
          </ul>
          <p>
            Base légale : notre intérêt légitime à faire fonctionner et à améliorer un projet éducatif. Vous pouvez vous y
            opposer à tout moment avec le réglage ci-dessus.
          </p>
        </section>

        <section aria-labelledby="duree" className="privacy__section">
          <h2 id="duree" className="privacy__title">
            Combien de temps
          </h2>
          <table className="privacy__table">
            <caption className="privacy__caption">Durées de conservation</caption>
            <thead>
              <tr>
                <th scope="col">Donnée</th>
                <th scope="col">Durée</th>
              </tr>
            </thead>
            <tbody>
              {RETENTION.map((row) => (
                <tr key={row.what}>
                  <th scope="row">{row.what}</th>
                  <td>{row.how}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="qui" className="privacy__section">
          <h2 id="qui" className="privacy__title">
            Qui les traite
          </h2>
          <ul className="privacy__bullets">
            <li>
              <strong>Le responsable</strong> : l’équipe {BRAND.teamName}, qui a créé le Musée 2046 pour la Nuit de
              l’Info 2026.
            </li>
            <li>
              <strong>Groq</strong>, aux États-Unis : vos réponses au Gardien et les textes du Détecteur lui sont envoyés
              pour être analysés par un modèle d’IA, au moment où vous les soumettez. C’est nécessaire au fonctionnement
              de ces deux outils, même si vous refusez la conservation.
            </li>
            <li>
              <strong>Vercel</strong>, qui héberge le site, et notre fournisseur de base de données, qui stocke ce qui est
              décrit plus haut.
            </li>
          </ul>
          <p>Personne d’autre n’y a accès, rien n’est vendu, et aucun traceur publicitaire n’est utilisé.</p>
        </section>

        <section aria-labelledby="droits" className="privacy__section">
          <h2 id="droits" className="privacy__title">
            Vos droits
          </h2>
          <p>
            Vous pouvez demander l’accès à vos données, leur effacement, leur limitation, ou vous opposer à leur
            utilisation. Le plus simple : le bouton « Supprimer mes données » ci-dessus efface tout ce qui est lié à ce
            navigateur, immédiatement.
          </p>
          <p>
            Pour toute autre question, écrivez-nous sur le{' '}
            <a href={REPO_URL} rel="noopener noreferrer" target="_blank">
              dépôt GitHub du projet (nouvel onglet)
            </a>
            {' '}; les messages y sont publics, n’y mettez donc rien de personnel. Vous pouvez aussi adresser une
            réclamation à la{' '}
            <a href="https://www.cnil.fr/fr/plaintes" rel="noopener noreferrer" target="_blank">
              CNIL (nouvel onglet)
            </a>
            .
          </p>
          <p>
            Le musée n’utilise pas de cookie pour vous suivre. Votre passe de visiteur, vos succès et vos choix restent
            dans le stockage local de votre navigateur ; effacer les données du site les supprime.
          </p>
        </section>

        <p className="visite__note">
          <Link href="/visite">Retour à la visite</Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
