# Note Brandak · Musée 2046

Pack utilisé : « Nuit de l'Info · Défi kit ». Marque créée dans Brandak : **Musée 2046** (type Application), avec les couleurs du site : bleu nuit royal `#0B1433` (principale), or vif `#FFA51F` (secondaire) et glace `#9ED8EE`. Le logo est le symbole du site (couronne d'or et « 2046 »). Tous les designs sont donc redessinés aux couleurs du musée, comme le reste de l'interface.

Nous avons choisi peu de designs, chacun placé à un endroit précis du parcours. Les fichiers sont dans `public/brandak/`.

## Les designs et leur place dans le site

| Fichier | Design Brandak | Où il apparaît | Pourquoi |
|---|---|---|---|
| `onboarding-tap.svg` | Tutoriels et aide · étape « 1 » avec un doigt qui touche | Aide « Comment visiter », étape « cliquez sur une œuvre » | Apprend le geste principal du musée 3D |
| `onboarding-hint.svg` | Tutoriels et aide · curseur sur « + » avec une astuce | Aide « Comment visiter », étape « l'œuvre vient à vous » | Explique le clic qui attire l'œuvre dans sa vitrine |
| `onboarding-map.svg` | Illustrations d'onboarding · carte, repère et chemin | Aide « Comment visiter », étape « défilez pour avancer », et menu « Plan du musée » | Le défilement est un trajet dans le temps |
| `onboarding-explore.svg` | Illustrations d'onboarding · boussole et cartes | Page « Visite accessible » (en-tête) | Invite à explorer les œuvres sans 3D |
| `pass-medal.svg` | Icônes à recolorer · médaille « Premier pas » | **Design détourné** : sceau du pass visiteur délivré par le Gardien | Une médaille de réussite devient la preuve qu'on a passé le contrôle d'entrée : le « premier pas » dans le musée |
| `empty-search.svg` | États vides · loupe et point d'interrogation | Détecteur de vérité, avant toute analyse (« Rien à analyser… pour l'instant ») | L'état vide montre quoi faire au lieu d'un écran blanc |
| `empty-messages.svg` | États vides · deux bulles de discussion | Le Gardien avant l'interrogatoire, et le livre d'or vide | Annonce une conversation |
| `empty-offline.svg` | États vides · nuage sans connexion | « Le Gardien est hors ligne » quand l'IA ne répond pas, et l'absence de 3D | Erreur claire, avec un repli qui marche |
| `maintenance.svg` | États vides · engrenages et barrière | IA limitée en débit : « Le musée reprend son souffle » | Distingue une attente d'une panne |
| `error-404.svg` | États vides · 404 | Page introuvable | Erreur à l'image de la marque |
| `error-500.svg` | États vides · erreur | Erreur serveur | Idem |
| `icons-sheet.svg` | Icônes à recolorer · planche d'icônes | Référence des icônes de l'interface | Une seule famille d'icônes, aux couleurs du site |
| `icon-rocket.svg` | Icônes à recolorer · fusée | Section « Souvenirs du futur » (2027–2046) | Signale les œuvres imaginées |
| `qr-site.svg` | QR codes · QR seul | Carte « Sur votre téléphone » de l'accueil | Ouvrir le musée sur mobile |
| `logo-symbol.svg` | Logo de la marque Musée 2046 dans Brandak | Logo de l'accueil et du HUD | Le même symbole que sur tous les designs |
| `app-icon.png` | Écrans de lancement · icône d'appli | Favicon, icône d'écran d'accueil (`src/app/favicon.ico`, `icon.png`, `apple-icon.png`) | Le site garde son identité dans l'onglet |
| `splash.webp` | Écrans de lancement · écran de lancement | Écran de chargement pendant que la 3D se prépare | Pas d'écran vide au démarrage |
| `og-image.png` | Images OG · page | Aperçu du lien (Open Graph, X, messageries), via `src/app/opengraph-image.png` | Le lien partagé au jury s'affiche proprement |
| `og-repo.png` | Images OG · dépôt | Aperçu social du dépôt GitHub | Même identité sur le dépôt |

## Cohérence

Les couleurs du site viennent d'un seul fichier de tokens (`src/styles/tokens.css`) et ce sont les mêmes que celles de la marque Brandak. Les designs ne sont pas montrés à côté de l'application : chacun est utilisé dans l'interface, à l'endroit indiqué ci-dessus.

## À vérifier

- Le QR code pointe vers `https://4-d-museum.vercel.app`, l'adresse réelle du site (avec un tiret). Celui exporté de Brandak visait `4d-museum.vercel.app`, une page introuvable. Il a été redessiné dans le même style (modules arrondis, repères bleu nuit, couronne au centre), puis décodé pour vérifier l'adresse. Si l'adresse change encore, il faut le régénérer.
- Le logo est provisoire (couronne et « 2046 ») tant que le logo de l'équipe n'est pas prêt.
