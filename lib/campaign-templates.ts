/**
 * Modèles de campagnes de présentation, prêts à envoyer (à relire et adapter).
 * Champs de fusion : {{prenom}} {{nom}} {{societe}} {{ville}}.
 */
export type CampaignTemplate = {
  key: string; label: string; audience: string; name: string; subject: string; preheader: string; body: string; ctaLabel: string; ctaUrl: string; image: string;
  /** Catégories d'établissements cochées d'office dans les destinataires. */
  categories?: string[]; featured?: boolean;
  /** "flyer" : e-mail visuel court (voir lib/email-template.ts). */
  layout?: string; flyer?: Record<string, string>;
};

const SIGNATURE = `Bien cordialement,

**L'équipe CARLITE**
Pièces détachées et véhicules électriques · conseil technique partout en France
[carlite.fr](https://carlite.fr)`;

const QUI = `## Qui sommes-nous ?
**CARLITE est une entreprise française** spécialisée depuis plus de 20 ans dans les véhicules électriques légers : quadricycles, golfettes et utilitaires. Nous vendons des véhicules neufs (livrés en kit, montage par nos partenaires en France), des occasions révisées et un large stock de **pièces détachées** : batteries, chargeurs, convertisseurs, éclairage, afficheurs.`;

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    key: "lithium", featured: true, layout: "flyer", label: "⚡ Flyer – batterie lithium pour golfettes et voiturettes",
    audience: "Campings, golfs, hôtels, collectivités, entreprises équipés de golfettes",
    categories: ["camping", "golf", "hotel", "collectivite", "entreprise", "loueur"],
    name: "Batterie lithium – flyer", subject: "Vos véhicules électriques manquent d'autonomie ?",
    preheader: "Batterie lithium 48 V – 105 Ah : sans entretien, recharge rapide. Un clic pour être rappelé.",
    body: `Bonjour {{prenom}},

Vos golfettes et voiturettes perdent en autonomie ? CARLITE remplace leurs batteries plomb par du **lithium** : plus léger, sans entretien, la puissance toute la journée.`,
    ctaLabel: "Voir la batterie lithium", ctaUrl: "/accessoires/batterie-lithium-105ah?utm_content=flyer-lithium", image: "",
  },
  {
    key: "pieces", featured: true, label: "🔧 Pièces détachées en stock",
    audience: "Garages, réparateurs, loueurs, clients équipés",
    categories: ["garage", "revendeur", "loueur", "camping", "golf", "entreprise"],
    name: "Pièces détachées – disponibilités", subject: "{{prenom}}, vos pièces pour véhicules électriques en stock",
    preheader: "Chargeurs, batteries lithium, convertisseurs DC/DC, éclairage LED, afficheurs : expédition partout en France.",
    body: `Bonjour {{prenom}},

Un chargeur qui lâche, un afficheur hors service, un éclairage à remplacer : chez **CARLITE**, nous avons en stock les pièces des quadricycles, golfettes et utilitaires électriques.

## Les plus demandées
- **Chargeurs** 12 V à 72 V (IES, Techni-Power, PBM…)
- **Batteries lithium** et kits de conversion plomb → lithium
- **Convertisseurs DC/DC**, onduleurs, contacteurs
- **Éclairage LED** : phares de travail, rampes
- **Afficheurs et commandes** (Curtis, Topcon, COBO…)

[Rechercher une pièce sur le site](/accessoires)

Une référence introuvable ? Répondez à cet e-mail avec une photo de la pièce : nous la trouvons pour vous.

${SIGNATURE}`,
    ctaLabel: "Rechercher une pièce", ctaUrl: "/accessoires?utm_content=pieces", image: "",
  },
  {
    key: "golfettes", label: "Golfettes & utilitaires en kit – campings, golfs, hôtels",
    audience: "Campings, golfs, hôtels, domaines, villages vacances",
    categories: ["camping", "golf", "hotel"],
    name: "Présentation – golfettes en kit", subject: "Une golfette électrique pour {{societe}} ?",
    preheader: "Golfettes 2 places à benne, livrées en kit, montage par un partenaire près de chez vous.",
    body: `Bonjour {{prenom}},

Accueil des clients, transport de bagages, entretien des espaces : à **{{societe}}**, une golfette électrique fait gagner du temps à vos équipes, **en silence et sans émission**.

${QUI}

## Notre gamme
- **EG202EH** : golfette 2 places compacte, batterie lithium, jusqu'à 100 km d'autonomie, **dès 6 900 € HT**
- Benne arrière, couleurs et sellerie au choix grâce au [configurateur](/configurateur)

Nos véhicules sont **livrés en kit, non montés** : nous vous mettons en relation avec un partenaire monteur proche de chez vous.

Souhaitez-vous recevoir un devis ? Il vous suffit de répondre à cet e-mail.

${SIGNATURE}`,
    ctaLabel: "Découvrir les véhicules", ctaUrl: "/vehicules?utm_content=golfettes", image: "",
  },
  {
    key: "collectivites", label: "Mairies & collectivités", audience: "Mairies, services techniques, communautés de communes",
    categories: ["collectivite"],
    name: "Présentation – collectivités", subject: "Véhicules électriques pour les services techniques de {{ville}}",
    preheader: "Utilitaires électriques compacts et pièces détachées : une entreprise française à votre service.",
    body: `Bonjour,

Espaces verts, propreté, entretien des bâtiments : vos services techniques ont besoin de véhicules **compacts, silencieux et sans émission**, et de pièces disponibles rapidement.

${QUI}

Nous pouvons vous transmettre une offre détaillée ou étudier l'entretien de votre parc existant (batteries, chargeurs, éclairage).

Répondez simplement à cet e-mail en indiquant le service concerné.

${SIGNATURE}`,
    ctaLabel: "Voir nos solutions", ctaUrl: "/vehicules?utm_content=collectivites", image: "",
  },
  {
    key: "occasions", label: "Occasions révisées", audience: "Particuliers, clients, prospects",
    categories: ["particulier"],
    name: "Occasions du moment", subject: "Nos véhicules électriques d'occasion révisés",
    preheader: "Quadricycles et golfettes d'occasion, contrôlés par notre atelier.",
    body: `Bonjour {{prenom}},

Vous cherchez un véhicule électrique à petit prix ? Nos **occasions révisées** passent toutes par notre atelier : batterie testée, freins, éclairage, pneus.

[Voir les occasions disponibles](/occasion)

Nos occasions partent vite : répondez à cet e-mail pour être prévenu des prochaines arrivées.

${SIGNATURE}`,
    ctaLabel: "Voir les occasions", ctaUrl: "/occasion?utm_content=occasions", image: "",
  },
];
