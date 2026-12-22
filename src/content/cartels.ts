/**
 * The museum's cartels: the French text of every work, keyed by id.
 *
 * Facts for real events were checked against the sources listed with each work. Works after 2026 are « souvenirs du
 * futur »: imagined, but extrapolated from real research, which their sources point to.
 */
export interface Cartel {
  /** Plaque title, French sentence case, at most 48 characters. */
  title: string;
  /** One-line teaser, distinct from the story. */
  summary: string;
  /** Three to five sentences: what happened, when, where, who. */
  story: string;
  where: string;
  who: string;
  /** One or two sentences: why it matters for 2046. */
  whyItMatters: string;
  /** One to three links to reputable sources. */
  sources: string[];
  /** Short field label shown on the cartel (Santé, Espace, Climat…). */
  domain: string;
  /** Replaces the year where the work is shown as the coda, not a point in time. */
  yearLabel?: string;
  /** One-line tagline (the finale only). */
  tagline?: string;
  /** The line that frames the finale as the museum's coda. */
  coda?: string;
}

export const CARTELS = {
  '2007-smartphone': {
    title: 'Le smartphone tactile',
    domain: 'Numérique',
    summary: 'Un téléphone, un appareil photo et le Web réunis sous un écran qu’on pilote du doigt.',
    story:
      'Le 9 janvier 2007, au salon Macworld de San Francisco, Steve Jobs présente l’iPhone : un téléphone, un baladeur et un appareil Internet réunis sous un écran multipoint qu’on pilote du doigt. Le clavier physique disparaît, l’écran devient l’interface. En 2008, Google lance Android et l’App Store ouvre ses portes : n’importe qui peut écrire une application pour des millions de poches. En quelques années, le smartphone devient l’ordinateur le plus répandu de la planète.',
    where: 'San Francisco, États-Unis, au salon Macworld',
    who: 'Apple et Steve Jobs, puis Google avec Android',
    whyItMatters:
      'En 2046, une grande partie de l’humanité s’informe d’abord par un écran de poche. C’est là que l’info et l’intox se croisent chaque jour, et là que l’esprit critique doit vivre aussi.',
    sources: ['https://www.apple.com/newsroom/2007/01/09Apple-Reinvents-the-Phone-with-iPhone/'],
  },
  '2012-higgs-ia': {
    title: 'La découverte du boson de Higgs',
    domain: 'Physique',
    summary: 'Le CERN trouve la particule qui manquait pour expliquer la masse de la matière.',
    story:
      'Le 4 juillet 2012, au CERN, près de Genève, les expériences ATLAS et CMS annoncent la découverte d’une nouvelle particule dans les collisions du Grand collisionneur de hadrons. C’est le boson de Higgs, prédit dès 1964 pour expliquer comment les particules élémentaires acquièrent leur masse. Des milliers de chercheurs venus de dizaines de pays ont contribué à le traquer, et François Englert et Peter Higgs reçoivent le prix Nobel de physique dès 2013. La même année 2012, un autre basculement a lieu à Toronto : le réseau de neurones AlexNet, de l’équipe de Geoffrey Hinton, remporte haut la main le concours de reconnaissance d’images ImageNet et lance l’apprentissage profond, base de l’IA moderne.',
    where: 'CERN, à la frontière franco-suisse, près de Genève',
    who: 'Les collaborations ATLAS et CMS ; François Englert et Peter Higgs pour la théorie',
    whyItMatters:
      'Une idée écrite sur le papier en 1964, confirmée près de cinquante ans plus tard par une collaboration mondiale. En 2046, cette patience et ce partage des données restent le modèle d’une science digne de confiance.',
    sources: [
      'https://home.cern/science/physics/higgs-boson',
      'https://www.nobelprize.org/prizes/physics/2013/summary/',
      'https://physicstoday.aip.org/news/cerns-higgs-boson-discovery-the-pinnacle-of-international-scientific-collaboration',
      'https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html',
    ],
  },
  '2012-crispr': {
    title: 'CRISPR-Cas9 : les ciseaux génétiques',
    domain: 'Santé',
    summary: 'Un outil emprunté aux défenses des bactéries permet de modifier l’ADN avec précision.',
    story:
      'En juin 2012, Emmanuelle Charpentier et Jennifer Doudna publient dans la revue Science une façon de programmer CRISPR-Cas9, un système qui protège les bactéries contre les virus. Un court ARN guide l’enzyme Cas9 vers une séquence précise de l’ADN, qu’elle coupe à cet endroit. Simple et peu coûteux, l’outil gagne en quelques mois les laboratoires du monde entier. Les deux chercheuses reçoivent le prix Nobel de chimie en 2020, et fin 2023 un premier traitement fondé sur CRISPR est autorisé contre la drépanocytose et la bêta-thalassémie.',
    where: 'Umeå, en Suède, et Berkeley, en Californie',
    who: 'Emmanuelle Charpentier et Jennifer Doudna, avec leurs équipes',
    whyItMatters:
      'Soigner une maladie génétique en corrigeant sa cause est devenu possible. En 2046, la question n’est plus seulement « peut-on ? » mais « doit-on ? », et elle se tranche ensemble.',
    sources: [
      'https://www.nobelprize.org/prizes/chemistry/2020/summary/',
      'https://www.gov.uk/government/news/mhra-authorises-world-first-gene-therapy-that-aims-to-cure-sickle-cell-disease-and-transfusion-dependent-thalassemia',
    ],
  },
  '2015-odd-climat': {
    title: 'L’accord de Paris sur le climat',
    domain: 'Climat',
    summary: 'Pour la première fois, presque tous les pays du monde s’engagent ensemble contre le réchauffement.',
    story:
      'Le 12 décembre 2015, à la COP21 du Bourget, près de Paris, les Parties à la convention climat de l’ONU adoptent l’accord de Paris. L’objectif : contenir le réchauffement nettement en dessous de 2 °C et poursuivre l’effort pour le limiter à 1,5 °C. Chaque pays fixe ses propres engagements et doit les relever tous les cinq ans ; l’accord entre en vigueur dès le 4 novembre 2016. Trois mois plus tôt, à New York, les 193 États membres de l’ONU avaient adopté un autre texte : les 17 objectifs de développement durable, à atteindre d’ici 2030.',
    where: 'Le Bourget, près de Paris, pendant la COP21',
    who: 'Les Parties à la convention-cadre des Nations unies sur les changements climatiques',
    whyItMatters:
      'L’accord a donné au monde un cap commun et un calendrier vérifiable. En 2046, chaque dixième de degré évité se compte encore en vies, en récoltes et en villes protégées.',
    sources: [
      'https://unfccc.int/most-requested/key-aspects-of-the-paris-agreement',
      'https://sdgs.un.org/2030agenda',
    ],
  },
  '2019-trou-noir': {
    title: 'La première image d’un trou noir',
    domain: 'Espace',
    summary: 'Huit radiotélescopes reliés à travers la Terre photographient l’ombre d’un trou noir.',
    story:
      'Le 10 avril 2019, la collaboration Event Horizon Telescope dévoile la première image d’un trou noir : un anneau de lumière autour d’une ombre, au cœur de la galaxie M87, à 55 millions d’années-lumière. Ce trou noir, M87*, pèse environ 6,5 milliards de fois la masse du Soleil. Les mesures avaient été prises en avril 2017 par huit radiotélescopes répartis du pôle Sud à Hawaï, en passant par le Chili, le Mexique, l’Arizona et l’Espagne, synchronisés pour former un télescope virtuel de la taille de la Terre. Plus de 200 chercheurs ont ensuite mis deux ans à reconstruire l’image, avec plusieurs équipes indépendantes pour la vérifier.',
    where: 'Huit radiotélescopes sur six sites, du Chili au pôle Sud, d’Hawaï à l’Espagne, au Mexique et en Arizona',
    who: 'La collaboration Event Horizon Telescope, plus de 200 chercheurs',
    whyItMatters:
      'En reliant ses instruments, l’humanité voit ce qu’aucun pays ne verrait seul. En 2046, c’est aussi une leçon de preuve : une image extraordinaire, confirmée par des équipes indépendantes avant d’être publiée.',
    sources: ['https://www.eso.org/public/news/eso1907/'],
  },
  '2020-arnm': {
    title: 'Les vaccins à ARN messager',
    domain: 'Santé',
    summary: 'Trente ans de recherche patiente deviennent un vaccin en moins d’un an.',
    story:
      'En décembre 2020, moins d’un an après l’apparition de la Covid-19, les premiers vaccins à ARN messager sont autorisés, d’abord au Royaume-Uni le 2 décembre. Au lieu d’injecter un virus affaibli, on transmet aux cellules une notice qui leur fait fabriquer une protéine du virus, que le système immunitaire apprend à reconnaître. Cette percée repose sur les travaux de Katalin Karikó et Drew Weissman, qui avaient montré en 2005 comment rendre l’ARN tolérable pour l’organisme. BioNTech avec Pfizer, puis Moderna, produisent des milliards de doses, et Karikó et Weissman reçoivent le prix Nobel de médecine en 2023.',
    where: 'Philadelphie, à l’université de Pennsylvanie ; Mayence, chez BioNTech ; Cambridge (Massachusetts), chez Moderna',
    who: 'Katalin Karikó et Drew Weissman ; BioNTech, Pfizer et Moderna',
    whyItMatters:
      'Un vaccin se conçoit désormais en quelques semaines dès que la séquence d’un virus est connue. En 2046, cette rapidité est notre meilleure assurance contre les prochaines pandémies.',
    sources: ['https://www.nobelprize.org/prizes/medicine/2023/summary/'],
  },
  '2022-james-webb': {
    title: 'Le télescope spatial James-Webb',
    domain: 'Espace',
    summary: 'Un miroir doré de 6,5 mètres remonte le temps jusqu’aux premières galaxies.',
    story:
      'Lancé le 25 décembre 2021 par une Ariane 5 depuis Kourou, en Guyane, le télescope James-Webb rejoint un point d’équilibre à 1,5 million de kilomètres de la Terre. Le 12 juillet 2022, la NASA, l’ESA et l’Agence spatiale canadienne publient ses premières images, dont un champ profond semé de milliers de galaxies. En captant l’infrarouge, Webb observe des galaxies nées quelques centaines de millions d’années après le Big Bang. La même année, le 30 novembre, l’IA générative entre dans le quotidien avec ChatGPT : écrire, coder et créer avec une machine devient l’affaire de tous.',
    where: 'Lancé de Kourou, en Guyane, il observe depuis le point de Lagrange L2',
    who: 'La NASA, l’Agence spatiale européenne et l’Agence spatiale canadienne',
    whyItMatters:
      'Webb repousse la limite de ce que nous savons de nos origines. En 2046, à l’heure où une IA peut fabriquer n’importe quelle image, ses clichés rappellent la valeur d’une image dont on connaît la source.',
    sources: ['https://science.nasa.gov/mission/webb/', 'https://science.nasa.gov/mission/webb/webbs-first-images'],
  },
  '2024-fusee': {
    title: 'La fusée rattrapée par sa tour',
    domain: 'Espace',
    summary: 'Un premier étage géant revient se poser entre les bras de sa tour de lancement.',
    story:
      'Le 13 octobre 2024, à Starbase, au Texas, SpaceX lance le cinquième vol d’essai de Starship, la plus grande fusée jamais construite. Sept minutes après le décollage, le premier étage Super Heavy revient vers son pas de tir et se fait saisir en vol par les deux bras mécaniques de la tour. Au lieu d’être perdu en mer, l’étage est récupéré pour être réutilisé : la réutilisation, ouverte par les atterrissages de Falcon 9 depuis 2015, change d’échelle. Starship est aussi l’atterrisseur retenu par la NASA pour ramener des astronautes sur la Lune avec le programme Artemis.',
    where: 'Starbase, près de Boca Chica, au Texas',
    who: 'SpaceX et ses équipes d’ingénieurs',
    whyItMatters:
      'Une fusée qu’on réutilise coûte bien moins cher qu’une fusée qu’on jette. En 2046, c’est ce qui rend crédibles les bases lunaires et les premiers voyages vers Mars.',
    sources: [
      'https://www.scientificamerican.com/article/spacex-catches-a-falling-starship-a-first-in-spaceflight-history/',
      'https://www.nasa.gov/humans-in-space/artemis/',
    ],
  },
  '2026-prisme-ia': {
    title: 'Prisme, le détecteur de vérité',
    domain: 'Information',
    yearLabel: '2026 → 2046',
    tagline: 'Info ou intox ?',
    coda: 'Inventé en 2026, toujours debout en 2046',
    summary: 'Collez un texte : Prisme en mesure la fiabilité et vous montre pourquoi.',
    story:
      'Prisme est né pendant la Nuit de l’Info, du 3 au 4 décembre 2026, pour relever le défi « Info ou intox ? ». Comme un prisme décompose la lumière, il décompose un texte selon six critères : les sources, le ton, les affirmations absolues, les chiffres, les dates et la cohérence. Il croise des règles explicables et un modèle de langage, puis rend un score de 0 à 100 avec les passages qui le justifient. Il dit aussi ce qu’il ne peut pas vérifier : il juge la plausibilité d’un texte, pas sa vérité absolue. C’est la seule œuvre du musée qui ne se regarde pas : elle s’utilise.',
    where: 'La Nuit de l’Info, du coucher au lever du soleil, du 3 au 4 décembre 2026',
    who: 'L’équipe lablabi lab',
    whyItMatters:
      'Savoir douter, vérifier et remonter à la source est devenu une compétence de base. En 2046, quand n’importe qui peut fabriquer un texte, une voix ou une image crédibles, c’est l’outil qu’il faut garder sous la main.',
    sources: ['https://www.nuitdelinfo.com/'],
  },
  '2029-evtol': {
    title: 'Les premiers taxis aériens électriques',
    domain: 'Mobilité',
    summary: 'Des appareils électriques à décollage vertical relient aéroports et centres-villes.',
    story:
      'En 2029, les premières lignes régulières de taxis aériens électriques ouvrent entre de grands aéroports et les centres-villes. Ces appareils décollent à la verticale comme des hélicoptères puis volent comme des avions, portés par plusieurs rotors électriques bien plus silencieux. Ils restent pilotés, sur des couloirs aériens suivis par le contrôle aérien comme ceux des avions de ligne. Ce souvenir du futur prolonge des étapes réelles : en octobre 2024, l’aviation civile américaine a publié les règles de pilotage de cette nouvelle catégorie d’aéronefs, et la NASA prépare leur intégration dans l’espace aérien.',
    where: 'Entre les aéroports et les centres de grandes métropoles',
    who: 'Constructeurs d’aéronefs électriques, pilotes et autorités de l’aviation civile',
    whyItMatters:
      'Un trajet d’une heure en voiture devient un saut de quelques minutes, sans carburant fossile. En 2046, tout l’enjeu est de les rendre accessibles à tous, et pas seulement à quelques-uns.',
    sources: [
      'https://www.faa.gov/newsroom/new-rule-faa-ready-air-travel-future',
      'https://www.nasa.gov/mission/advanced-air-mobility/',
    ],
  },
  '2030-ville-eponge': {
    title: 'Les villes-éponges',
    domain: 'Ville',
    summary: 'Les villes boivent la pluie au lieu de la rejeter dans les égouts.',
    story:
      'En 2030, année butoir des objectifs de développement durable de l’ONU, de nombreuses métropoles ont adopté le modèle de la ville-éponge. Parcs inondables, sols perméables, noues et toits végétalisés retiennent la pluie là où elle tombe, la filtrent et la rendent aux nappes. Les rues y gagnent aussi de l’ombre et de la fraîcheur pendant les canicules. Ce souvenir du futur prolonge une idée bien réelle : celle de l’architecte paysagiste chinois Kongjian Yu, sur laquelle la Chine a lancé seize villes pilotes dès 2015. Le bilan des objectifs reste contrasté, mais la ville-éponge compte parmi leurs réussites.',
    where: 'Des métropoles du monde entier, sur le modèle des villes pilotes chinoises',
    who: 'Urbanistes, paysagistes et habitants, dans la lignée de Kongjian Yu',
    whyItMatters:
      'Les pluies extrêmes et les canicules se multiplient avec le réchauffement. En 2046, une ville qui absorbe l’eau est une ville qui protège ses habitants.',
    sources: [
      'https://www.scientificamerican.com/article/sponge-cities-can-limit-urban-floods-and-droughts/',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC7061963',
      'https://sdgs.un.org/goals/goal11',
    ],
  },
  '2033-quantique-adn': {
    title: 'L’ordinateur quantique tolérant aux erreurs',
    domain: 'Numérique',
    summary: 'Des milliers de qubits logiques calculent enfin sans se laisser dérouter par le bruit.',
    story:
      'En 2033, un ordinateur quantique exécute pour la première fois un milliard d’opérations sur 2 000 qubits logiques, protégés des erreurs par des codes correcteurs. Refroidi près du zéro absolu sous son lustre doré de câbles, il simule des molécules et des matériaux hors de portée des supercalculateurs. Ce souvenir du futur prolonge une feuille de route réelle : IBM a annoncé en 2025 un premier système de 200 qubits logiques pour 2029, à Poughkeepsie, dans l’État de New York. À ses côtés mûrit un autre pari : archiver les données du monde dans de l’ADN synthétique, d’une densité inouïe et stable des siècles.',
    where: 'Des centres de calcul quantique, dans la lignée de celui de Poughkeepsie (New York)',
    who: 'Physiciens et ingénieurs du calcul quantique ; chercheurs du stockage sur ADN',
    whyItMatters:
      'Concevoir un médicament ou une batterie en simulant chaque atome change le rythme de la découverte. En 2046, c’est aussi un défi pour la cryptographie qui protège nos échanges.',
    sources: [
      'https://www.ibm.com/quantum/blog/large-scale-ftqc',
      'https://www.ibm.com/roadmaps/quantum/2033+',
      'https://www.microsoft.com/en-us/research/project/dna-storage/',
    ],
  },
  '2036-traducteur': {
    title: 'Le traducteur vocal universel',
    domain: 'Langues',
    summary: 'Une oreillette traduit la parole en direct, en gardant la voix de celui qui parle.',
    story:
      'En 2036, une oreillette discrète traduit une conversation presque en temps réel entre une centaine de langues. Chacun parle sa langue maternelle et entend l’autre dans la sienne, avec une voix qui garde son intonation. Le modèle tourne dans l’appareil lui-même, sans envoyer la conversation sur Internet. Ce souvenir du futur prolonge des travaux réels : en 2025, la revue Nature a publié SeamlessM4T, un modèle de traduction de la parole et du texte pour près de 100 langues. Les langues rares restent le grand chantier, faute d’enregistrements pour les apprendre.',
    where: 'Dans l’oreille de chacun, partout dans le monde',
    who: 'Chercheurs en traduction automatique et linguistes des langues rares',
    whyItMatters:
      'Ne plus avoir besoin d’une langue commune pour se comprendre ouvre l’école, le soin et le travail à tous. En 2046, il faut aussi savoir vérifier une traduction : une machine peut se tromper d’une voix très assurée.',
    sources: ['https://www.nature.com/articles/s41586-024-08359-z'],
  },
  '2039-fusion': {
    title: 'La première centrale à fusion',
    domain: 'Énergie',
    summary: 'L’énergie des étoiles alimente pour la première fois un réseau électrique.',
    story:
      'En 2039, une centrale à fusion fournit pour la première fois de l’électricité au réseau de façon continue. Dans son tokamak, des aimants supraconducteurs confinent un plasma de deutérium et de tritium chauffé à plus de 100 millions de degrés. Ce souvenir du futur suit un calendrier réel : en 2024, le réacteur expérimental ITER, à Saint-Paul-lez-Durance, en Provence, a fixé à 2039 le début de ses expériences au deutérium-tritium. Le chemin avait été ouvert le 5 décembre 2022 au laboratoire Lawrence Livermore, en Californie : pour la première fois, une réaction de fusion avait libéré plus d’énergie que les lasers n’en avaient apporté au combustible.',
    where: 'Un premier site industriel, pendant qu’ITER expérimente à Saint-Paul-lez-Durance',
    who: 'Les équipes d’ITER et les entreprises de la fusion',
    whyItMatters:
      'Une énergie sans CO₂ en fonctionnement, au combustible abondant, et qui s’éteint d’elle-même en cas de problème. En 2046, elle commence à peine à compter : les renouvelables ont fait l’essentiel du chemin, la fusion vient s’y ajouter.',
    sources: [
      'https://www.iter.org/sites/default/files/media/2024-07/baseline_press_conference_summary_july-2024_b.pdf',
      'https://lmf.llnl.gov/science/achieving-fusion-ignition',
    ],
  },
  '2042-bio-impression': {
    title: 'Le premier cœur bio-imprimé greffé',
    domain: 'Santé',
    summary: 'Un cœur imprimé avec les cellules du patient bat dans sa propre poitrine.',
    story:
      'En 2042, une équipe chirurgicale greffe le premier cœur bio-imprimé à partir des propres cellules d’un patient. Reprogrammées en cellules souches, ces cellules ont été déposées couche par couche avec leurs vaisseaux dans un gel, puis le tissu a mûri plusieurs semaines en bioréacteur. Comme l’organe porte l’identité immunitaire du patient, aucun traitement antirejet à vie n’est nécessaire. Ce souvenir du futur prolonge un programme réel : en 2024, l’agence américaine ARPA-H a lancé PRINT pour bio-imprimer à la demande des reins, des cœurs et des foies. Les tissus plus simples ont ouvert la voie, le cœur est venu en dernier.',
    where: 'Un hôpital universitaire et son unité de bio-impression',
    who: 'Chirurgiens, biologistes des cellules souches et ingénieurs en bio-impression',
    whyItMatters:
      'Chaque année, des dizaines de milliers de patients attendent une greffe qui ne vient pas. En 2046, les listes d’attente commencent enfin à fondre.',
    sources: ['https://arpa-h.gov/explore-funding/programs/print'],
  },
  '2045-textile': {
    title: 'Le textile thermo-cinétique',
    domain: 'Matériaux',
    summary: 'Une veste qui transforme la chaleur du corps et la marche en électricité.',
    story:
      'En 2045, une veste en textile thermo-cinétique remporte le grand prix du concours Lépine, à Paris. Ses fibres thermoélectriques convertissent l’écart de température entre la peau et l’air en courant, et ses fils triboélectriques, une piste réelle mais ici imaginée, récupéreraient l’énergie de chaque pas. De quoi alimenter des capteurs de santé ou recharger un téléphone sans prise. Ce souvenir du futur prolonge des travaux réels : en 2020, la revue Nature Communications décrivait un tissu étirable, tissé de fibres thermoélectriques, qui produit du courant à partir de la chaleur du corps.',
    where: 'Le concours Lépine, à Paris',
    who: 'Une équipe d’inventeurs en textiles intelligents',
    whyItMatters:
      'Chaque appareil qui se recharge en marchant, c’est une batterie et une prise de moins. En 2046, l’énergie la plus propre est celle qu’on ne gaspille pas.',
    sources: [
      'https://www.nature.com/articles/s41467-020-14399-6',
      'https://www.nature.com/articles/s41467-019-08846-2',
      'https://www.concours-lepine.com/',
    ],
  },
} satisfies Record<string, Cartel>;

export type CartelId = keyof typeof CARTELS;

/** The cartel of a work, or undefined for an unknown id. */
export function cartelOf(id: string): Cartel | undefined {
  return Object.hasOwn(CARTELS, id) ? (CARTELS as Record<string, Cartel>)[id] : undefined;
}

const SOURCE_NAMES: [host: string, name: string][] = [
  ['nobelprize.org', 'Prix Nobel'],
  ['physicstoday.aip.org', 'Physics Today'],
  ['papers.nips.cc', 'NeurIPS'],
  ['gov.uk', 'Gouvernement britannique'],
  ['ncbi.nlm.nih.gov', 'PubMed Central'],
  ['home.cern', 'CERN'],
  ['unfccc.int', 'ONU Climat'],
  ['un.org', 'Nations unies'],
  ['eso.org', 'ESO'],
  ['nasa.gov', 'NASA'],
  ['apple.com', 'Apple'],
  ['scientificamerican.com', 'Scientific American'],
  ['nuitdelinfo.com', 'Nuit de l’Info'],
  ['faa.gov', 'FAA'],
  ['ibm.com', 'IBM'],
  ['microsoft.com', 'Microsoft Research'],
  ['nature.com', 'Nature'],
  ['iter.org', 'ITER'],
  ['llnl.gov', 'Lawrence Livermore'],
  ['arpa-h.gov', 'ARPA-H'],
  ['concours-lepine.com', 'Concours Lépine'],
];

/** A short, readable name for a source link: the institution, or the bare host name. */
export function sourceLabel(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
  const known = SOURCE_NAMES.find(([h]) => host === h || host.endsWith(`.${h}`));
  return known ? known[1] : host;
}
