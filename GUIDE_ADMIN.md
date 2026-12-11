# Guide administrateur — Trail Tafaray

Ce document indique **où modifier chaque élément** du site, sans toucher au code.

Connexion admin : utilisez l'URL privée communiquée aux administrateurs
(compte créé dans Supabase → Authentication → Users).

L'URL privée ne remplace pas l'authentification ni la vérification des droits administrateur.

## Messages de contact

1. Avant le déploiement, exécuter `supabase/migrations/20261211190000_contact_messages.sql` dans le SQL Editor Supabase. La migration corrige aussi l'ancienne adresse dans les textes de `site_settings`.
2. Les messages sont enregistrés dans Supabase et accessibles dans Admin → **Messages** : consulter, marquer comme lu, répondre par e-mail ou supprimer. Le badge est actualisé toutes les minutes.
3. La lecture et les modifications passent uniquement par l'API après vérification de la session et de `ADMIN_EMAILS` ; une connexion Supabase ordinaire ne donne pas accès aux messages. L'insertion publique est validée et limitée, y compris pour les appels directs à Supabase.
4. Pour recevoir une notification à `trailtafaray@gmail.com`, configurez SMTP comme décrit dans `CONFIG_GMAIL.md`, ou `RESEND_API_KEY` et un `RESEND_FROM` autorisé par Resend. Sans service configuré, ou en cas d'échec de notification, le message reste dans l'administration et le visiteur en est informé.

Le limiteur de l'API utilise la fonction partagée `consume_public_rate_limit` de `supabase/migrate_certificats_securite.sql` si elle est installée, sinon un compteur mémoire par instance. Les limites des insertions directes reposent sur les en-têtes IP fournis par l'infrastructure et sur un plafond global ; elles ne remplacent pas une protection anti-bot en amont.

## Certificats finisher

1. Exécuter dans l'ordre `supabase/migrations/20261211_certificats.sql`, `supabase/migrations/20261211150000_certificats_sexe.sql`, puis `supabase/migrations/20261211160000_certificats_prives.sql` dans Supabase. La dernière migration rend le bucket privé : les anciens liens publics cessent de fonctionner et l'ancien site ne peut plus afficher les PDF jusqu'au déploiement de cette version.
2. Dans TMH → Certificats, vérifier les modèles par course puis exporter le pack ZIP.
3. Dans Admin → Certificats, importer ce ZIP. Les PDF sont envoyés directement vers Supabase par groupes de cinq. La reprise cochée par défaut ignore les certificats déjà publiés pour la même course et le même dossard. Décocher cette option permet de les remplacer.
4. Les coureurs recherchent leur certificat sur `/certificats` avec leur dossard et leur nom de famille. Les liens PDF signés expirent après 5 minutes ; relancer la recherche pour obtenir un nouveau lien.

Les PDF sont stockés dans le bucket privé `certificats`. Un lien signé peut être partagé jusqu'à son expiration. Le nom et le dossard étant affichés dans les résultats publics, leur combinaison n'est pas une authentification forte. Avec la reprise désactivée, un nouvel import remplace l'entrée correspondant à la même course et au même dossard ; il ne retire pas les autres entrées.
L'ancien lien `/certificat` redirige vers `/certificats`. Le bouton de réinitialisation supprime après confirmation les certificats publiés et leurs PDF associés ; il ne supprime pas les fichiers devenus orphelins lors d'anciens imports.

L'import continue pendant la navigation entre les onglets de l'administration, mais pas si la page est fermée ou rechargée. Après une coupure, sélectionnez à nouveau le même ZIP pour reprendre ; les envois déjà terminés ne sont pas répétés. Le sexe des certificats importés avant cette mise à jour reste inconnu et ces lignes apparaissent uniquement dans le filtre « Tous ». Pour afficher les classements, activez « Résultats visibles » dans Admin → Visibilité modules.

---

## 1. Inscriptions

| Action | Où |
|--------|-----|
| Voir la liste | Admin → **Inscriptions** |
| Filtrer statut / course | Menus en haut du tableau |
| Valider / Refuser | Boutons verts / rouges (statut En attente) |
| **Supprimer** un participant | Bouton **Supprimer** (confirmation) |
| Export TMH (validées) | Bouton **Export TMH (validées)** |
| Export nouvelles seulement | Bouton **Export nouvelles** |

- Nouvelle inscription = toujours **En attente**
- Seules les **Validé** partent dans le CSV TMH (20 colonnes, sans référence Mobile Money)
- La **catégorie** est calculée automatiquement (âge + course) ; hors grille → **Hors catégorie (HC)**

---

## 2. Courses

| Action | Où |
|--------|-----|
| Liste / ajouter / modifier | Admin → **Courses** |
| Tarif, distance, dénivelé, textes | Formulaire de modification |
| **Photo** affichée sur l’accueil | Champ **image_url** (upload) |
| Carte / profil / GPX | Champs dédiés + upload |
| Désactiver (sans supprimer l’historique) | Bouton Activer / Désactiver |
| Supprimer une course sans inscription | Bouton **Supprimer** après confirmation ; si des inscriptions existent, désactivez-la |
| Fiche publique | `/courses/slug` + bouton **En savoir plus** |

Le tarif de l'onglet Courses est affiché sur le site et utilisé lors de l'inscription. Le formulaire actualise les courses et tarifs régulièrement et au retour sur la page ; le tarif est revérifié lors de l'envoi.
Pour une nouvelle course, indiquez son type d'épreuve et ajoutez son nom aux règles applicables dans **Catégories âge**. Sans règle correspondante, la catégorie est **HC**.
Avant de supprimer une course, fermez temporairement les inscriptions et attendez la fin des envois en cours : la vérification des inscrits et la suppression sont deux opérations distinctes.

---

## 3. Catégories d’âge

| Action | Où |
|--------|-----|
| Gérer les grilles | Admin → **Catégories âge** |
| Âge min / âge max | Champs principaux de chaque ligne |
| Courses autorisées | Cases à cocher |
| Ajouter / supprimer | Boutons dédiés |
| Date de calcul de l’âge | **Date de référence** en haut de l’onglet |

Règle : si l’âge du participant ne correspond à aucune ligne active pour la course → **HC**.

---

## 4. Contenu page d’accueil

| Élément | Où |
|---------|-----|
| Titre / sous-titre | Admin → **Contenu** |
| **Image principale (hero)** | Contenu → IMAGE PRINCIPALE (URL ou upload) |
| Date / lieu événement | Contenu |
| Textes courses / événements | Contenu |
| Tarifs courses | Admin → Courses |

---

## 5. Visibilité des modules

Admin → **Visibilité**

- Inscriptions ouvertes / fermées  
- Résultats visibles  
- Partenaires / actualités visibles  

---

## 6. Mobile Money & navette

Admin → **Mobile Money**

| Champ | Rôle |
|-------|------|
| Numéros MVola / Orange / Airtel | Affichés au participant |
| Bénéficiaire / titulaire / instructions | Texte affiché |
| **Tarif navette** | Ar par personne |
| Frais (fixe ou %) | Par opérateur |
| Tarifs courses | Selon champs présents |

Le **montant total** est recalculé côté serveur (pas de confiance au navigateur).

---

## 7. Partenaires

Admin → **Partenaires**

- Ajout nom, type, description, logo (upload), site web  
- Logo **cliquable** vers le site si URL renseignée  
- Types : sponsor officiel, principal, institutionnel, technique, média, logistique, autre  
- Section publique « Devenir partenaire » → mailto `trailtafaray@gmail.com`

---

## 8. Photos / Galerie

Admin → **Photos**

1. Upload ou URL  
2. Case **visible**  
3. Affichage : `/galerie` + extrait accueil  

**Si l’image ne s’affiche pas** : Supabase Storage → bucket `photos` **public** + policy SELECT publique.

---

## 9. Pages légales & règlement

Admin → **Contenu** (bas de page)

- Mentions légales → `/mentions-legales`  
- Confidentialité → `/confidentialite`  
- Règlement → `/reglement`  

---

## 10. Documents téléchargeables

Admin → **Documents** → page publique `/documents`  
(PDF règlement, guides, cartes, etc.)

---

## 11. Pied de page & réseaux

Admin → **Pied de page**

Texte, email, téléphone, adresse, Facebook, Instagram, YouTube.

---

## 12. Résultats

Admin → **Résultats** (import / gestion selon écran)  
Visibilité : onglet **Visibilité**.

---

## 13. Journal d’audit

Admin → **Journal audit**  
Trace : validations, refus, suppressions, exports TMH.

---

## Rappels sécurité

- Ne partagez jamais la clé **service_role**  
- Un seul compte admin fort (mot de passe long)  
- Activez la **MFA** dans Supabase Auth si possible  
- Les exports et suppressions exigent d’être **connecté** admin  
