# Trail Tafaray – Site officiel

Site Next.js + Supabase pour l'Association Trail Tafaray (inscriptions, admin, contenu dynamique).

## Prérequis
- Node.js 18+
- Compte Supabase (projet déjà créé)

## Installation
```bash
npm install
cp .env.local.example .env.local
# Remplir les 3 variables Supabase dans .env.local
```

## Base de données
1. SQL Editor Supabase → exécuter `supabase/schema.sql` (nouveau projet)
   OU `supabase/migrate_extra.sql` (si tables déjà créées)
2. Storage → créer un bucket public nommé `photos`
3. Authentication → Users → créer un utilisateur admin
4. Vérifier que la section 2 de `supabase/migrate_certificats_securite.sql` a été exécutée pour installer le compteur anti-abus partagé. Les inscriptions, contacts et recherches de certificats renvoient une erreur 503 si ce compteur est indisponible ; vérifiez la migration avant tout déploiement.
5. Appliquer `supabase/migrations/20261213160000_contact_validation.sql` après la migration des messages de contact pour protéger aussi les insertions directes.

## Lancer
```bash
npm run dev
```
- Site : http://localhost:3000
- Admin : utilisez l'URL privée communiquée aux administrateurs.

## Production (Vercel)
1. Pousser sur GitHub
2. Importer sur Vercel
3. Ajouter les mêmes variables d'environnement
4. Déployer

## Admin
Connexion sécurisée via Supabase Auth.
Gestion : inscriptions, contenu, tarifs, visibilité modules, Mobile Money, partenaires, actualités, photos, résultats, export TMH.
