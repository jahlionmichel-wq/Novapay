# Mise en ligne de NOVA PAY

L’aperçu E2B sert aux tests dans l’environnement de développement. Son URL n’est pas un domaine public permanent et peut être protégée par un jeton d’accès. Pour obtenir une adresse publique durable, déployer l’application sur Vercel (ou un serveur Node.js) et lui connecter PostgreSQL.

## Avant le premier déploiement

1. Créer une base PostgreSQL hébergée (Neon, Supabase, Render ou PostgreSQL sur VPS) et copier son URL avec SSL.
2. Définir les variables d’environnement du projet à partir de `.env.example` :
   - `DATABASE_URL` : URL PostgreSQL hébergée.
   - `ADMIN_EMAIL` : adresse réelle de l’administrateur initial.
   - `ADMIN_PASSWORD` : secret unique de 12 caractères minimum, jamais publié ni réutilisé.
3. Importer ce dépôt dans Vercel (ou démarrer le serveur Next.js en production sur un serveur Node) et lancer le déploiement. La première requête API initialise les tables et le compte admin si la base est neuve.
4. Une fois connecté comme admin, configurer les **vraies** adresses FaucetPay et Crypto ainsi que les contacts du support, puis activer les canaux voulus.
5. Associer un domaine et activer HTTPS. Copier ensuite le domaine fourni par l’hébergeur — c’est ce domaine qui sera le lien public à partager.
6. Pour recevoir les alertes admin par email, crée un compte gratuit Resend avec `lunabennetiseya@gmail.com` comme adresse de compte, puis ajoute `RESEND_API_KEY` dans Vercel. Le code utilise alors `onboarding@resend.dev` pour le mode test et envoie les notifications à cette même adresse. Pour envoyer vers une autre adresse ou avec une adresse NOVA PAY, vérifie un domaine que tu contrôles chez Resend et définis `RESEND_FROM_EMAIL` et `ADMIN_NOTIFICATION_EMAIL`. Le forfait gratuit comprend 3 000 envois par mois et 100 par jour. Sans `RESEND_API_KEY`, les demandes restent enregistrées dans Admin, mais aucun email n’est envoyé.

## Sécurité et paiements

- Les canaux de paiement sont volontairement désactivés et leurs adresses vides au premier démarrage. Ne les active pas avant d’avoir vérifié les wallets et réseaux dont tu contrôles les fonds.
- Les dépôts sont déclarés puis vérifiés manuellement par l’admin. Les retraits sont aussi payés manuellement et marqués comme traités depuis l’admin : aucune transaction blockchain réelle n’est envoyée automatiquement.
- Les soldes des comptes de démonstration et les historiques de test ont été supprimés. Les nouveaux membres commencent avec un solde de `$0.00`.
- Avant d’accepter de vrais membres, ouvre **Admin → Sécurité** et change le mot de passe de l’admin existant. Pour une nouvelle base, utilise immédiatement `ADMIN_EMAIL` et `ADMIN_PASSWORD`.

## Aperçu de développement

Le lien E2B généré par la prévisualisation est réservé à cette plateforme et à la session de développement. Il ne remplace pas une adresse de production publique.
