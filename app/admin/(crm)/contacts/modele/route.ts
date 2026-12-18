import { getAdmin } from "@/lib/admin-auth";

/** Modèle de fichier d'import (CSV, s'ouvre dans Excel). */
export async function GET() {
  if (!(await getAdmin())) return new Response("Unauthorized", { status: 401 });
  const rows = [
    ["Liste", "Catégorie", "Société", "Prénom", "Nom", "Fonction", "E-mail", "Téléphone", "Code postal", "Ville", "Département", "Région", "Site web", "Source", "Origine"],
    ["Clients pièces", "particulier", "", "Marie", "Durand", "", "marie.durand@exemple.fr", "06 00 00 00 00", "92100", "Boulogne-Billancourt", "92", "Île-de-France", "", "Salon 2026", "Carte de visite"],
    ["Golfs Île-de-France", "golf", "Golf de l'Exemple", "Paul", "Martin", "Intendant", "intendance@golf-exemple.fr", "01 00 00 00 00", "78000", "Versailles", "78", "Île-de-France", "https://golf-exemple.fr", "Annuaire", "Données publiques"],
    ["Mairies Loiret|Collectivités", "collectivite", "Mairie de Exemple", "", "", "Services techniques", "mairie@exemple.fr", "", "45000", "Orléans", "45", "Centre-Val de Loire", "", "Annuaire service-public.fr", "Données publiques"],
  ];
  const csv = "﻿" + rows.map((r) => r.map((c) => `"${c}"`).join(";")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="modele-import-contacts-carlite.csv"' } });
}
