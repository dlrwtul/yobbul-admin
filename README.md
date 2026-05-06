# Yobbul Admin

Interface d'administration back-office de la plateforme Yobbul : supervision des commandes, gestion des livreurs et du KYC, support client, finances et configuration tarifaire. SPA React 19 + Vite, authentifiée par JWT RS256 avec 2FA TOTP obligatoire.

---

## Prérequis

| Outil | Version | Notes |
|---|---|---|
| Node.js | >= 22.x | `node --version` |
| npm | >= 10.x | `npm --version` |
| yobbul-api | démarré | fournit le backend admin |

---

## Installation rapide

```bash
cd yobbul-admin

# 1. Dépendances
npm install

# 2. Variables d'environnement
cp .env.example .env
# Renseigner VITE_API_URL (URL du backend admin)

# 3. Démarrer le serveur de développement
npm run dev
# → http://localhost:5173
```

---

## Variables d'environnement

| Variable | Description | Exemple | Requis |
|---|---|---|---|
| `VITE_API_URL` | URL de base du backend admin | `http://localhost:3000/api/v1/admin` | Oui |

> Sans cette variable, l'application utilise `http://localhost:3000/api/v1/admin` comme valeur par défaut (voir `src/api/client.ts`).

---

## Architecture

```
yobbul-admin/
├── src/
│   ├── api/
│   │   ├── client.ts          # adminClient Axios — Bearer token en mémoire,
│   │   │                      #   cookie httpOnly refresh, queue de refresh silencieux
│   │   ├── config.api.ts      # PricingConfig, AIConfig, snapshots historique
│   │   ├── finance.api.ts     # KPIs, transactions, virements, codes promo
│   │   └── tickets.api.ts     # Tickets support, messages, agents, escalade, crédit
│   │
│   ├── lib/
│   │   └── tokenStore.ts      # Access token en mémoire (jamais localStorage/cookie)
│   │
│   ├── store/
│   │   ├── auth.store.ts      # Zustand persist — user + isAuthenticated (pas de token)
│   │   └── ui.store.ts        # urgentUnassigned (badge sidebar)
│   │
│   ├── hooks/
│   │   ├── useAdminAuth.ts    # login, verifyTotp, setupTotp, initSession, inactivityTimer
│   │   └── usePermissions.tsx # usePermissions(), ProtectedRoute HOC, CanAccess component
│   │
│   ├── utils/
│   │   └── permissions.ts     # Matrice RBAC (7 rôles) + can(role, action)
│   │
│   ├── pages/
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx         # Flux 2 étapes : credentials → TOTP
│   │   │   └── TwoFactorSetupPage.tsx # QR + 2 confirmations + recovery codes
│   │   ├── dashboard/
│   │   │   ├── DashboardPage.tsx     # 6 KPI cards + charts + onglet carte
│   │   │   └── components/
│   │   │       ├── OpsMap.tsx        # Leaflet + Socket.io — livreurs + commandes live
│   │   │       ├── RevenueChart.tsx  # Recharts LineChart 24 h
│   │   │       └── PaymentsChart.tsx # Recharts BarChart 30 j
│   │   ├── orders/
│   │   │   ├── OrdersPage.tsx        # TanStack Table pagination serveur, filtres, export XLSX
│   │   │   └── components/
│   │   │       ├── OrderDetailModal.tsx  # 2 colonnes : infos + timeline + photos + actions
│   │   │       └── RefundDialog.tsx      # Remboursement Wave / crédits
│   │   ├── drivers/
│   │   │   ├── DriversPage.tsx       # Liste avec filtres statut/niveau/véhicule/note
│   │   │   ├── DriverProfilePage.tsx # 4 onglets : Info / Docs / Performance / Gains
│   │   │   └── components/
│   │   │       └── DriverStatusDialog.tsx # Suspension durée + justification
│   │   ├── kyc/
│   │   │   ├── KYCQueuePage.tsx      # File triée SLA overdue-first, score IA, 30 s refetch
│   │   │   └── components/
│   │   │       └── KYCReviewModal.tsx # Zoom/rotation docs, selfie vs CNI, multi-step approve/reject
│   │   ├── support/
│   │   │   ├── SupportPage.tsx       # 8 colonnes, SLA >2 h, badge urgent-unassigned, filtres
│   │   │   ├── TicketDetailPage.tsx  # 2 colonnes : conversation + contexte
│   │   │   └── components/
│   │   │       ├── ConversationPanel.tsx # Bulles, macros, suggestions IA, Ctrl+Enter
│   │   │       └── ContextPanel.tsx      # Expéditeur, commande liée, actions rapides, selects inline
│   │   ├── finance/
│   │   │   └── FinancePage.tsx       # 4 onglets : KPIs+chart / transactions / virements / promos
│   │   └── settings/
│   │       └── SettingsPage.tsx      # 3 onglets : tarification (live preview) / IA / historique
│   │                                 #   double confirmation "CONFIRMER" — super_admin seulement
│   │
│   ├── components/
│   │   ├── layout/Layout.tsx         # Sidebar + header + route outlet
│   │   ├── shared/StatusBadge.tsx    # Badge coloré pour tous les statuts
│   │   └── ui/                       # Button, Card, Input… (shadcn/ui)
│   │
│   └── router.tsx                    # createBrowserRouter — RequireAuth + routes protégées
│
├── e2e/                              # Tests Playwright (ADM-01 → ADM-12)
│   ├── helpers/api-mock.ts           # page.route() mocks + injectAuthState()
│   ├── auth.spec.ts                  # ADM-01, 02, 03
│   ├── orders.spec.ts                # ADM-04, 05
│   ├── drivers.spec.ts               # ADM-06
│   ├── kyc.spec.ts                   # ADM-07
│   ├── tickets.spec.ts               # ADM-08, 09
│   ├── finance.spec.ts               # ADM-10, 11
│   └── config.spec.ts                # ADM-12
│
├── playwright.config.ts              # Config Playwright (chromium, webServer dev)
└── vite.config.ts                    # Alias @ → src/, port 5173
```

### Sécurité — JWT en mémoire

```
[LoginPage] → POST /auth/login  → { accessToken, user }
                                        │
                               tokenStore.set(token)   ← module-level variable
                               authStore.setUser(user) ← Zustand persist (pas de token)
                                        │
[Chaque requête] → adminClient interceptor → Authorization: Bearer <token>

[Refresh silencieux] :
  401 reçu → _refreshing flag → POST /auth/refresh (cookie httpOnly)
           → nouveau token → tokenStore.set() → rejouer la file d'attente
```

### RBAC — 7 rôles

| Rôle | Accès principal |
|---|---|
| `super_admin` | Tout, y compris Config (tarifs + IA) |
| `admin` | Tout sauf Config |
| `support_agent` | Support tickets uniquement |
| `finance` | Finances uniquement |
| `dispatcher` | Dashboard + commandes |
| `kyc_agent` | File KYC uniquement |
| `analyst` | Dashboard + analytics (lecture seule) |

---

## Commandes disponibles

```bash
# Développement
npm run dev                  # Serveur Vite HMR → http://localhost:5173

# Build
npm run build                # tsc --noEmit + vite build → dist/
npm run preview              # Prévisualisation du build → :4173

# Qualité
npm run lint                 # ESLint

# Tests E2E Playwright
npm run test:e2e             # Lancer les 12 scénarios (headless)
npm run test:e2e:ui          # Interface graphique Playwright
npm run test:e2e:headed      # Mode avec navigateur visible
npm run test:e2e:debug       # Debugger Playwright
npm run test:e2e:report      # Ouvrir le rapport HTML
```

---

## API / Endpoints consommés

### Authentification admin

| Méthode | Path | Description |
|---|---|---|
| `POST` | `/auth/login` | Credentials → access token + user |
| `POST` | `/auth/totp/verify` | Vérifier le code TOTP |
| `GET` | `/auth/totp/setup` | Récupérer QR + secret pour setup 2FA |
| `POST` | `/auth/totp/confirm` | Confirmer setup 2FA → recovery codes |
| `POST` | `/auth/refresh` | Renouveler l'access token |

### Modules métier (sélection)

| Méthode | Path | Description |
|---|---|---|
| `GET` | `/dashboard/kpis` | 6 KPI temps réel |
| `GET` | `/orders` | Liste paginée des commandes |
| `POST` | `/orders/:id/refund` | Rembourser une commande |
| `GET` | `/drivers` | Liste des livreurs |
| `PATCH` | `/drivers/:id/status` | Suspendre / réactiver un livreur |
| `GET` | `/drivers/kyc` | File de dossiers KYC |
| `PATCH` | `/drivers/kyc/:id/approve` | Approuver un dossier KYC |
| `PATCH` | `/drivers/kyc/:id/reject` | Rejeter avec raison |
| `GET` | `/tickets` | Liste des tickets support |
| `POST` | `/tickets/:id/messages` | Envoyer un message |
| `POST` | `/tickets/:id/escalade` | Escalader un ticket |
| `POST` | `/tickets/:id/credit` | Créditer le compte client |
| `GET` | `/finance/kpis` | KPIs financiers |
| `GET` | `/finance/transactions` | Transactions paginées + filtrées |
| `POST` | `/finance/payouts/trigger-all` | Virer tous les livreurs éligibles |
| `GET` | `/settings/pricing` | Configuration tarifaire §2.7 |
| `PUT` | `/settings/pricing` | Sauvegarder la config tarifaire |
| `GET` | `/settings/ai` | Configuration IA (dispatch + fraude) |
| `PUT` | `/settings/ai` | Sauvegarder la config IA |
| `POST` | `/settings/restore/:id` | Restaurer un snapshot de config |

---

## Tests

```bash
# Prérequis : serveur de développement sur :5173
# (le webServer de playwright.config.ts le lance automatiquement)

# Tous les scénarios Playwright (headless)
npm run test:e2e

# Rapport interactif HTML
npm run test:e2e:report

# Un fichier spécifique
npx playwright test e2e/auth.spec.ts

# Mode debug (Playwright Inspector)
npm run test:e2e:debug

# Tous les tests en parallèle workers=1 (forcé pour éviter les conflits d'état)
```

Les tests mockent **toutes les requêtes API** via `page.route()` — aucun backend requis.

---

## Déploiement

### Nginx (SPA)

```bash
# 1. Build
npm run build

# 2. Servir dist/ avec Nginx
server {
    listen 80;
    root /var/www/yobbul-admin/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://yobbul-api:3000;
    }
}
```

### Docker

```bash
# Build de l'image
docker build -t yobbul/admin:latest .

# Run
docker run -d \
  -p 8080:80 \
  -e VITE_API_URL=https://api.yobbul.sn/api/v1/admin \
  --name yobbul-admin \
  yobbul/admin:latest
```

### Kubernetes

```bash
kubectl apply -f k8s/admin/
kubectl rollout status deployment/yobbul-admin -n yobbul
```
