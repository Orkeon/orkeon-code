# Développement

Cette page s'adresse à qui modifie Orkeon Code : les vérifications qu'un changement doit passer, comment lancer un
crew seul, d'où viennent les typings du runtime, comment l'épingle sur Orkeon se déplace, et comment une release se
fait. Les règles du code sont dans [CONTRIBUTING.md](../../CONTRIBUTING.md) (en anglais), son organisation dans
[Architecture](architecture.md).

## Les vérifications

| Commande | Ce qu'elle prouve | Il faut |
|---|---|---|
| `npm test` | Chaque `*.test.ts` sous `tests/` passe (`node --test`, suppression native des types), la règle de dépendance de `tests/repository/architecture.test.ts` comprise | Node 24 |
| `npm run typecheck` | Tout le projet passe le contrôle de types (`scripts/typecheck.mjs`, `tsc` sur `tsconfig.json`, une ligne par erreur) | `npm ci` |
| `npm run bundle:check` | Chaque commande et chaque crew se bundle avec les options esbuild du runtime, sans aucune API Node | `npm ci` |
| `npm run check:provenance` | Aucun marqueur du matériau d'un autre produit dans les sources (`scripts/provenance-markers.json`) ; `-- --strict` exige aussi que la baseline soit vide, comme le fait la CI | Node |
| `npm run docs:commands -- --check` | `docs/commands.md` et `docs/fr/commands.md` correspondent aux commandes | Node |
| `node scripts/check-docs-parity.mjs` | `docs/fr/` reflète `docs/` : chaque page a sa jumelle française, avec les mêmes niveaux de titres, les mêmes blocs de code et des tableaux de même longueur, et les deux `toc.yml` listent les mêmes pages | Node |
| `npm run check` | Tout ce qui précède | `npm ci` |
| `bash scripts/smoke-runtime.sh [--mode ...]` | Le vrai REPL charge chaque commande (`N loaded, 0 skipped, 0 conflicts`) | un runtime |
| `bash scripts/smoke-crew.sh` | `git-commit` committe sur une copie neuve de la fixture de démonstration sous `orkeon run --llm-mock` : un tour de crew dans le runtime, sans clé, sans réseau | un runtime, git |
| `bash scripts/smoke-validate.sh` | Chaque crew passe `orkeon run --validate` : le runtime résout les réglages, construit son hôte et vérifie le script jusqu'à son bundle (la directive de version, les types sur ses propres typings, esbuild) sans l'exécuter, sans clé, sans réseau | un runtime |
| `bash scripts/check-file-modes.sh` | Les scripts sont commités exécutables | git |
| `node scripts/render-prompts.mjs <dir>` | Écrit chaque prompt tel que le modèle le lit (`tests/support/fixtures/prompt-catalogue.ts`), pour relire un changement de prompt comme un `diff -r` de deux rendus ; `tests/repository/prompt-contract.test.ts` contrôle le même catalogue | Node 24 |

- La CI (`.github/workflows/ci.yml`) lance, en étapes séparées à chaque pull request et à chaque push sur `main`,
  les tests, le contrôle de types, la vérification de bundle, la garde de provenance, les deux pages des commandes à
  jour, la parité de la documentation et les modes de fichiers (soit `npm run check` plus les modes de fichiers).
- `runtime-smoke.yml` lance les trois smokes chaque lundi, à la demande (`workflow_dispatch`), et sur une pull
  request qui touche `.orkeon-version`, `orkeon-code`, un script de smoke ou ce qu'il lance
  (`scripts/setup-fixture.sh`, les réponses simulées sous `tests/fixtures/llm-mock/`), `src/commands/**`,
  `src/crews/**`, `src/shared/**` ou le workflow.
- Le job extrait les sources d'Orkeon à l'épingle lue dans `.orkeon-version`, construit le REPL et l'outil `orkeon`
  et lance le mode source, le runtime de référence : le REPL charge chaque commande, puis `git-commit` committe sur
  une copie neuve de la fixture de démonstration sous `--llm-mock` (`scripts/smoke-crew.sh`), la seule réponse du
  modèle lue dans `tests/fixtures/llm-mock/git-commit.jsonl` et comparée au `HEAD` de la fixture, puis chaque crew
  passe `orkeon run --validate` (`scripts/smoke-validate.sh`). L'étape de validation installe d'abord le
  compilateur TypeScript que le runtime épingle, dans `tools/scripting-typecheck` du checkout d'Orkeon, où le runtime
  le trouve.
- En local, `ORKEON_SOURCE=<un checkout d'Orkeon à l'épingle> bash scripts/smoke-runtime.sh --mode source`, puis
  `ORKEON_CODE_MODE=source bash scripts/smoke-crew.sh` et `ORKEON_CODE_MODE=source bash scripts/smoke-validate.sh`
  sont les mêmes vérifications.
- `--validate` a besoin d'un compilateur TypeScript : sans lui le runtime saute le contrôle de types, et le smoke
  fait échouer ce crew. Installez celui que le runtime épingle, une fois par checkout :
  `npm --prefix "$ORKEON_SOURCE/tools/scripting-typecheck" ci`.
  `ORKEON_Orkeon__Scripting__Toolchain__TscPath=<chemin absolu de tsc>` en nomme un autre.
- Le runtime juge un crew de ce projet comme un script procédural, puisqu'aucun n'assigne `globalThis.crew` dans sa
  propre source : `--validate` le bundle et ne l'exécute jamais ([ADR
  0025](../adr/0025-orkeon-after-317.md)).

## Lancer un crew seul

```bash
./orkeon-code run git-commit --demo
./orkeon-code run project-init --workspace ~/src/app
./orkeon-code run src/crews/_probe-shared-memory/probe.ork.ts --workspace <scratch> --trust   # a probe, by its path
```

`orkeon-code run` ([Exécutions autonomes et embarquées](headless.md)) trouve `orkeon run` comme le REPL trouve son
runtime ; dans un clone qui n'en a pas sur le PATH, il utilise l'outil `orkeon` (`Orkeon.Scripting.Cli`, nuget.org, nommé par `.config/dotnet-tools.json` ; le
SDK .NET qui le restaure et le lance est épinglé par `global.json`, comme celui d'Orkeon : `10.0.300` avec
`rollForward: latestFeature`) ou l'image `orkeon`, sur le dossier courant sauf si `--workspace` ou `--demo` en
décide autrement. Les deux sont une release : l'outil est sur nuget.org en
`1.4.0`, l'image est `ghcr.io/orkeon/orkeon:latest` (`1.4.0`), toutes deux à ce jour dix-neuf commits derrière l'épingle (l'outil `browser` parmi eux, que `1.4.0` a sous son ancien nom `firefox`, et l'agent en lecture seule d'Orkeon #500 : `main-loop` déclare son explorateur `.readOnly()`, si bien que chaque lancement de la boucle principale échoue sur `1.4.0` jusqu'à ce qu'une release du runtime porte Orkeon #503 : un tour d'`/assistant`, `/verify`, `/summary`, `/transcribe --then` et `/voice` ; et le formulaire de questions d'Orkeon #514 : `1.4.0` refuse `input_type: "form"`, si bien que chaque tour de questions de `/dev-spec` et `/dev-change` se lit `BLOCKED` avec l'avertissement `the form could not be shown: …`) ; l'outil ne porte pas
d'esbuild, le lanceur prend celui que `npm ci` a installé ; `ORKEON_CODE_MODE=source ORKEON_SOURCE=<checkout à l'épingle>` le
lance depuis un checkout d'Orkeon, construit sur place. Cet outil lit ses limites de script dans `Orkeon:Scripting:Limits`, pas dans
le `Orkeon:Cli:ScriptCommands:Limits` du REPL
([Configuration](configuration.md#les-settings-dont-orkeon-code-dépend)).

L'exécution est sans opérateur : personne ne répond aux questions de la garde de permission, et il n'y a pas de règles
de session. Avec la garde active, comme la règlent les settings d'exemple, un appel pour lequel le mode poserait la
question est refusé à la place (le modèle lit `DENIED: …`) : `main-loop` lancé sans mode tourne en `default`, donc ses
écritures, ses commandes et ses lectures réseau sont refusées. Donnez-lui un mode pour les laisser passer, par exemple
`--inputs '{"prompt":"…","permissionMode":"bypassPermissions"}'`, sur un projet que vous pouvez vous permettre de
modifier. La même commande lancée sans opérateur, depuis un planificateur, un job de CI ou une application :
[Exécutions autonomes et embarquées](headless.md).

## Typings

`src/crews/.orkeon/orkeon.d.ts` et `src/commands/.orkeon/orkeon-cli.d.ts` décrivent l'API du runtime. Ils sont
générés par `orkeon typings` depuis l'épingle : `ORKEON_SOURCE=<chemin d'un checkout d'Orkeon> npm run typings`,
jamais édités à la main, la même variable que lit le mode source du lanceur. Le checkout doit être à l'épingle, refusé
sinon (`npm run typings -- --any` passe outre) ; sans `ORKEON_SOURCE`, les typings viennent de la release de
`.config/dotnet-tools.json`, avec un avertissement, pas de l'épingle.

## Montée de version d'Orkeon

L'épingle est un commit du `main` d'Orkeon, jamais une release ([ADR 0013](../adr/0013-pin-on-orkeon-commit.md)). Elle
vit en quatre endroits qui doivent concorder (`tests/repository/version.test.ts` contrôle les deux premiers) :

1. `.orkeon-version` : le commit complet, dont le lanceur, `/status` et `/doctor` affichent les sept premiers caractères ;
2. `src/commands/_lib/status/meta.ts` : `ORKEON_RUNTIME_COMMIT`, le même commit ;
3. `package.json` : `esbuild`, épinglé à la version avec laquelle le runtime bundle
   (`tools/scripting-esbuild/package-lock.json` dans Orkeon/orkeon à ce commit) ;
4. `global.json` : le SDK .NET, le même épinglage que le `global.json` d'Orkeon à ce commit (`tests/repository/version.test.ts`
   le contrôle).

`.config/dotnet-tools.json` nomme la dernière release de `orkeon.scripting.cli`, pour le repli sur l'outil des typings
et d'`orkeon-code run` : il ne suit pas l'épingle. Puis :

```bash
export ORKEON_SOURCE=<an Orkeon checkout at the pin>
npm ci && npm run typings && npm run check && bash scripts/smoke-runtime.sh --mode source
```

et une session réelle sur la
fixture de démonstration (`/init`, `/assistant`, `/commit`, `/review`) avant de fusionner. Dependabot ne touche pas à
esbuild pour cette raison.

La majeure de `@types/node` suit la majeure de Node sur laquelle le projet tourne (`.nvmrc`, `engines.node` de
`package.json`) : des typings plus récents admettraient des API absentes à l'exécution. Dependabot s'en tient aux
montées mineures et de correctif ; la majeure se monte à la main, avec `.nvmrc`.

## Publier une release

1. Déplacez les entrées `[Unreleased]` de `CHANGELOG.md` sous `## [x.y.z] - YYYY-MM-DD`.
2. Montez `version` dans `package.json` et `CLI_VERSION` dans `src/commands/_lib/status/meta.ts` (le test les garde
   égaux), ainsi que les notes de release (`RELEASE_NOTES`) dans `src/commands/_lib/status/messages.ts`.
3. Lancez `ORKEON_SOURCE=<un checkout d'Orkeon à l'épingle> bash scripts/check-shared-memory.sh` (la sonde appelle
   `rag_eval` depuis son code, hors de la garde des permissions, donc rien n'est demandé, quel que soit le mode ; il lance la sonde par `orkeon-code run`, depuis les sources de l'épingle avec `ORKEON_SOURCE`, sinon
   sur le runner que trouve `orkeon-code run`, dans l'ordre des [Exécutions autonomes et embarquées](headless.md#en-un-coup-depuis-un-shell)) : le rappel de la mémoire
   partagée sur son jeu de référence doit finir sur `check-shared-memory: thresholds met` (recall@5 >= 0.85, MRR >= 0.70).
   La question sans réponse (q13) ne passe que si les réglages du runtime donnent `Orkeon:Rag:Retrieval:MinScore` :
   sans ce plancher, toute requête renvoie des passages, q13 échoue et la vérification aussi. Les exemples donnent 0,6.
4. Fusionnez, puis taguez `vx.y.z` sur `main` et poussez le tag : `release.yml` vérifie que le tag correspond, lance
   les vérifications et la garde de provenance stricte, et publie la GitHub Release avec les archives exécutables
   (`orkeon-code-<v>.tar.gz` et `.zip`, ce que les installeurs téléchargent), `install.sh` et `install.ps1`, les
   archives des sources, `SHA256SUMS` et une attestation de provenance du build (`gh attestation verify <file> --repo
   Orkeon/orkeon-code`). Son job `npm` publie ensuite le paquet sur npm avec sa provenance : par la publication de
   confiance (configurée sur npmjs.com pour ce dépôt), ou avec le secret `NPM_TOKEN` quand le dépôt en définit un ;
   une version avec un suffixe va sur le dist-tag `next`, toute autre sur `latest`.

Une version avec un suffixe (`-alpha.1`, `-rc.1`) est publiée en pré-release.
