# Premiers pas

<p align="center">
  <img src="../assets/kama-surfer-docker.jpg" alt="Mascotte d'Orkeon Code — un caméléon qui surfe sur une vague" width="200">
</p>

Orkeon Code est un ensemble de commandes et de crews en TypeScript ; le REPL
d'[Orkeon](https://github.com/Orkeon/orkeon) (*Read–Eval–Print Loop* : la console interactive) les exécute.
Le lanceur `orkeon-code` (et `orkeon-code.ps1` sous Windows) trouve un runtime, monte votre projet et démarre le
REPL. Il lui faut trois choses : un runtime, un fichier de settings et une clé d'API.

## 1. Installer

**Depuis une release** (Linux, macOS, WSL) : `install.sh`, publié avec chaque
[release](https://github.com/Orkeon/orkeon-code/releases), télécharge l'archive de cette release, la vérifie avec son
`SHA256SUMS` et l'installe dans `~/.local/lib/orkeon-code/<version>`, la commande `orkeon-code` dans `~/.local/bin` ;
ni `sudo`, ni clone, ni `npm ci`.

```bash
v=1.0.0-rc.3                                                     # the release to install
curl -fLO "https://github.com/Orkeon/orkeon-code/releases/download/v$v/install.sh"
bash install.sh                                                  # or: bash install.sh --prefix /opt/tools
orkeon-code --version
```

`install.sh --archive orkeon-code-<version>.tar.gz` installe une archive déjà téléchargée (vérifiée avec le
`SHA256SUMS` posé à côté, quand il y en a un). Relancé, il ne change rien ; une nouvelle release va dans son propre dossier et devient
`current`. `bash ~/.local/lib/orkeon-code/current/scripts/install.sh --uninstall` retire le programme et la commande,
jamais `~/.orkeon-code/`, où une installation garde ce qui est à vous : l'état et les sessions de chaque projet (`projects/`) et le dépôt de démo
(`demo/`) ; `ORKEON_CODE_HOME` désigne un autre dossier. Sous Windows, `install.ps1` fait de même dans
`%LOCALAPPDATA%\Programs\orkeon-code` et écrit `bin\orkeon-code.cmd`, que `cmd.exe` et PowerShell trouvent tous deux.

**Depuis npm** (Linux, macOS, Windows ; Node 24 ou plus récent, les `engines` du paquet) : le paquet porte les mêmes fichiers que l'archive de
la release, et esbuild avec eux.

```bash
npm install -g orkeon-code@next                                  # a prerelease; orkeon-code once 1.0 is out
orkeon-code --version
```

`npm update -g orkeon-code` et `npm uninstall -g orkeon-code` laissent eux aussi `~/.orkeon-code/` intact. En mode
Docker sous macOS, le programme doit se trouver dans un dossier que Docker Desktop partage avec ses conteneurs
(`/Users` par défaut) : un préfixe npm sous `/opt/homebrew` ou `/usr/local` n'en est pas un ; ajoutez-le dans
Settings > Resources > File sharing, ou utilisez `install.sh`.

`orkeon-code --version` affiche la version d'Orkeon Code, d'où il s'exécute (`install:` ou `clone:`), le commit
d'Orkeon attendu (l'épingle) et le runtime trouvé, sans rien démarrer.

**Depuis les sources**, pour modifier Orkeon Code ou suivre `main` :

```bash
git clone https://github.com/Orkeon/orkeon-code.git ~/orkeon-code
```

Si vous le souhaitez, mettez le lanceur dans votre `PATH` : `ln -s ~/orkeon-code/orkeon-code ~/.local/bin/orkeon-code`.
Un clone garde son état dans `.crew-output/` et sa démo dans `fixtures/`, et lit d'abord `config/appsettings.local.json`.

## 2. Settings et clé

```bash
cd ~/orkeon-code
cp config/appsettings.example.json config/appsettings.local.json
export DEEPSEEK_API_KEY=...
```

L'exemple vise DeepSeek ; tout point d'accès compatible OpenAI, ou un autre fournisseur pris en charge par Orkeon
(Anthropic compris), fonctionne en changeant `Llm:BaseUrl`, `Llm:Model` et `Llm:ApiKeyEnvVar`
([Configuration](configuration.md)). Une installation lit `~/.orkeon-code/appsettings.json` : `orkeon-code setup` l'écrit, ou copiez-y l'exemple de
`~/.local/lib/orkeon-code/current/config/` ([d'où viennent les settings](configuration.md#doù-viennent-les-settings)).
Le lanceur prend aussi `--settings FILE`. Un modèle sur cette machine à la place, sans clé : `config/appsettings.ollama.example.json`, sur
Ollama ([Configuration](configuration.md#le-llm)).

## 3. Choisir un runtime

**Windows** : `orkeon-code.ps1` n'a ni mode source ni `--demo` (`-Mode` n'accepte que `docker` ou `tool`) : le mode
tool sur le `orkeon-<version>-win-x64.zip` de la release est celui de Windows ; la voie que ce projet pratique est WSL
avec le lanceur bash ([tutoriel WSL](wsl-tutorial.md)). Sur les deux, un chemin écrit comme le disque l'écrit
(`C:\proj\src\a.ts`, `/mnt/c/proj/src/a.ts`) est lu comme son chemin `/workspace/…`, dans ce que vous tapez,
dans les appels du modèle et dans ce qu'une commande imprime ([architecture](architecture.md#le-vfs-et-la-plateforme-hôte)) ;
sous WSL un programme Windows n'est joignable que sans confinement, et reçoit encore des chemins `/mnt/c/…`.

- Orkeon Code est vérifié contre les sources d'Orkeon au commit de `.orkeon-version` (`049961d`, `main` après
  Orkeon/orkeon#518, dix-huit commits après Orkeon `1.4.0`, 2026-12-01) : le [mode source](#mode-source--un-checkout-dorkeon) exécute ce commit, le runtime de référence.
- Le [mode tool](#mode-tool--orkeon-repl-installé) (le paquet Debian sur le canal apt `stable`, les archives de
  release) exécute la dernière release d'Orkeon, `1.4.0`, et le
  [mode docker](#mode-docker--rien-à-installer-sauf-docker) son image, `ghcr.io/orkeon/orkeon:latest` : les deux sont
  à ce jour dix-huit commits derrière l'épingle, et n'ont pas ce qu'elle ajoute : l'outil `browser` (ils l'ont sous son
  ancien nom `firefox`, qu'Orkeon Code n'offre plus), les outils de chat, `--effort` sur le fournisseur
  `agent-cli`, et l'agent en lecture seule, que l'explorateur de la boucle principale est déclaré être : sur `1.4.0`
  chaque lancement de la boucle principale échoue, jusqu'à ce qu'une release du runtime porte Orkeon #503 : un tour de
  la conversation (`/assistant`, texte libre), `/verify`, `/summary`, `/transcribe --then` et `/voice` ; et le
  formulaire de questions d'Orkeon #514 : `1.4.0` refuse `input_type: "form"`, si bien que chaque tour de questions de
  `/dev-spec` et `/dev-change` laisse ses questions dans le fichier et se lit `BLOCKED` avec l'avertissement
  `the form could not be shown: Unknown input_type 'form'…`. `/status` dit
  quel runtime tourne
  ([ADR 0013](../adr/0013-pin-on-orkeon-commit.md)).
- Les typings sont ceux de l'épingle ([Développement](development.md#typings)).

Le lanceur prend le premier mode disponible, dans cet ordre, sauf si `--mode` en décide autrement.

### Mode tool : `orkeon-repl` installé

Le REPL est `orkeon-repl` (`Orkeon.ConsoleApp`) de la dernière release, `1.4.0`, à ce jour dix-huit commits derrière l'épingle (voir plus haut). Le paquet Debian et les
archives de release le livrent autonome, avec son propre esbuild : aucun .NET à installer.

**Debian et Ubuntu** (amd64, arm64) : le paquet `orkeon` installe `/usr/bin/orkeon-repl`. Ajoutez la source apt
d'Orkeon une fois, comme le décrit [Install with apt](https://github.com/Orkeon/orkeon/blob/main/docs/guides/install-with-apt.md),
puis `sudo apt install orkeon`. `1.4.0` est sur le canal `stable` ; une version candidate est publiée sur le canal
`rc` (`Suites: raw/apt/rc/`).

**Autres systèmes** : l'**archive complète** de la [release d'Orkeon](https://github.com/Orkeon/orkeon/releases) pour
votre plateforme : `orkeon-<version>-linux-x64.tar.gz`, `-linux-arm64`, `-osx-x64`, `-osx-arm64`, ou, sous Windows,
`orkeon-<version>-win-x64.zip` (la seule archive Windows qui porte `orkeon-repl` : le `.msi` est la CLI `orkeon` et
Orkeon Studio, sans `orkeon-repl` ni `install.ps1`). Vérifiez-la avec le `SHA256SUMS` de la release, extrayez-la et
lancez `./install.sh` : il installe dans `~/.local/lib/orkeon` et lie `orkeon-repl` dans
`~/.local/bin`, sans `sudo`. Sous Windows, `install.ps1` installe dans `%LOCALAPPDATA%\Programs\Orkeon` et ajoute son
dossier `bin` à votre `PATH` utilisateur.

```bash
v=1.4.0; rid=linux-x64       # the last release; or linux-arm64, osx-x64, osx-arm64
curl -fLO "https://github.com/Orkeon/orkeon/releases/download/v$v/orkeon-$v-$rid.tar.gz"
curl -fLO "https://github.com/Orkeon/orkeon/releases/download/v$v/SHA256SUMS"
sha256sum --check --ignore-missing SHA256SUMS
tar -xzf "orkeon-$v-$rid.tar.gz" && (cd "orkeon-$v-$rid" && ./install.sh)
```

Les archives `orkeon-cli-*` et le `.msi` (somme de contrôle dans `SHA256SUMS.msi`) ne portent que la CLI `orkeon`, pas
`orkeon-repl`.

Alternatives : l'outil .NET `Orkeon.ConsoleApp` depuis GitHub Packages (un token GitHub avec `read:packages` est
requis bien que le paquet soit public), ou `ORKEON_REPL` positionnée sur n'importe quelle ligne de commande qui
démarre le REPL. Aucun des deux ne livre esbuild : lancez `npm ci` une fois dans le checkout et le lanceur utilise
celui que npm a installé (`ORKEON_ESBUILD_PATH` le remplace).

### Mode docker : rien à installer sauf Docker

Le lanceur exécute `ghcr.io/orkeon/orkeon:latest`, l'image de la dernière release (`1.4.0` à ce jour,
dix-huit commits derrière l'épingle ; `ORKEON_CODE_IMAGE` nomme une autre image), qui porte le
REPL et esbuild ; l'image est construite pour `linux/amd64` et `linux/arm64`, et Docker tire celle de votre machine. Le projet est monté dans le
conteneur ; sous Linux, le conteneur tourne avec votre uid, si bien que les fichiers que l'agent écrit vous
appartiennent. L'outil shell tourne dans le conteneur.

L'image ne fixe aucune identité git, et git n'y lit aucun `~/.gitconfig` (Orkeon #404) : le lanceur remet donc au
conteneur `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME` et `GIT_COMMITTER_EMAIL`. Chacune que vous
exportez est gardée, et une absente est prise du `user.name` ou du `user.email` de votre git pour le projet
(`git config` dans l'espace de travail). Sans l'une ni l'autre, `/commit` s'arrête sur l'identité et dit quelles
variables exporter. Il faut pour cela une image d'Orkeon `1.3.0` ou plus récente : git dans l'image, et les variables
`GIT_*` transmises par `shell_command`. Le mode docker exécute l'`ghcr.io/orkeon/orkeon:latest` déjà présente sur votre
machine et ne la tire plus jamais : `docker pull ghcr.io/orkeon/orkeon:latest` la met à jour.

Le lanceur vérifie que le moteur répond avant de démarrer le conteneur : si Docker Desktop ou le service Docker est
arrêté, il le dit et ne démarre rien.

Le conteneur n'a pas de navigateur : le [pont d'outils](tool-bridge.md) lui prête le navigateur de votre machine.

### Mode source : un checkout d'Orkeon

`ORKEON_SOURCE=~/src/orkeon ./orkeon-code --mode source` construit `src/apps/Orkeon.ConsoleApp` dans ce checkout
(`dotnet build --no-restore`, sous le `global.json` du checkout), puis exécute la
`bin/Debug/net10.0/Orkeon.ConsoleApp.dll` construite, depuis votre projet, avec `dotnet <dll>`, qui ne lit aucun
`global.json` : un projet dont le `global.json` épingle un autre SDK fonctionne quand même. Il faut le SDK .NET 10, la
solution Orkeon restaurée une fois (`dotnet restore Orkeon.sln` dans le checkout), et esbuild : `npm ci` une fois dans
ce checkout, ou `ORKEON_ESBUILD_PATH`.

Le checkout devrait être au commit de `.orkeon-version`, celui contre lequel les commandes ont été vérifiées. Le
lanceur l'y amène lui-même quand rien de vous n'est en jeu : aucun fichier suivi modifié, sur `main` ou détaché, et en
retard sur l'épingle (récupéré depuis `origin main` s'il manque). Il dit alors `orkeon-code: ORKEON_SOURCE moved from
<sha7> to the pin 049961d.` et le build restaure la solution. Sinon (une branche à vous, du travail non commité, des
commits en avance sur l'épingle, ou `ORKEON_SOURCE_FOLLOW_PIN=0`), il laisse le checkout tel quel, avertit
(`orkeon-code: warning: ORKEON_SOURCE is at <sha7>, the pin of .orkeon-version is 049961d: the commands were checked
against the pin.`) et lance quand même.

### Aucun runtime sur la machine : celui qu'Orkeon Code télécharge

Aucun paquet publié à ce jour ne nomme de runtime : le `.orkeon-runtime` de chaque release, `1.0.0-rc.3` compris, est
vide, et sa release ne porte aucune archive du runtime. Sur une machine sans `orkeon-repl`, sans Docker et sans
`ORKEON_SOURCE`, installez `orkeon-repl` depuis l'archive de release d'Orkeon
([Mode tool](#mode-tool--orkeon-repl-installé)) ; `orkeon-code --version` dit alors `found: <version> (orkeon-repl,
…/VERSION)`. Sans `orkeon-repl` trouvé (sur le PATH, ou celui que nomme `ORKEON_REPL`), `orkeon-code runtime install`
dit que le paquet ne nomme aucun runtime à télécharger, et sort avec 1 ; avec un, il dit qu'il n'y a rien à télécharger
et nomme l'`orkeon-repl` utilisé, et sort avec 0.

La suite décrit ce que fait le lanceur pour un paquet qui en nomme un. Un paquet dont la release a publié des archives du runtime les nomme dans `.orkeon-runtime` : les sept caractères de
l'épingle dont elles sont construites, leur adresse et un SHA-256 par plateforme (`linux-x64`, `linux-arm64`,
`osx-x64`, `osx-arm64`). Sans `orkeon-repl`, sans Docker et sans `ORKEON_SOURCE`, le lanceur bash propose alors de
télécharger ce runtime :

- Il pose la question une fois, dans le terminal, et télécharge dans `~/.orkeon-code/runtime/<id>/` (environ
  120 Mo), nulle part ailleurs : pas de `sudo`, rien d'ajouté à votre `PATH`.
- L'archive est vérifiée contre la somme que porte le paquet ; un téléchargement qui diffère est supprimé et rien ne
  démarre.
- Sans terminal, rien n'est téléchargé et le lanceur sort avec le code 3. `ORKEON_CODE_RUNTIME_DOWNLOAD=1` donne
  l'accord d'avance, pour un pipeline.
- `orkeon-code runtime install` télécharge sans ouvrir de session, `orkeon-code runtime remove` supprime le dossier.

Une fois téléchargé, ce runtime tourne en mode tool et passe avant Docker ; un `orkeon-repl` de votre `PATH` passe
toujours en premier. Un paquet plus récent télécharge son propre runtime à son premier démarrage et supprime l'ancien.
Dans un checkout non plus, `.orkeon-runtime` ne nomme rien : utilisez le mode source. `orkeon-code.ps1` ne télécharge pas de
runtime.

## 4. Première session

```bash
orkeon-code --demo                   # a throwaway sample repository (fixtures/ in a clone, ~/.orkeon-code/demo once installed)
cd ~/src/my-project && orkeon-code   # the current directory is the project
orkeon-code --workspace ~/src/other  # or name it
```

Le premier démarrage dans un dossier demande si vous lui faites confiance ([Dossiers de confiance](permissions.md#dossiers-de-confiance)).
La bannière affiche le projet, les settings et le mode. Dans le REPL :

| Essayez | Ce qui se passe |
|---|---|
| `/doctor` | Montre la version, vérifie la configuration du LLM, les outils, les montages et ce qu'a réglé le fichier du projet |
| `/init` | Analyse le projet et écrit `AGENTS.md`, les instructions que l'agent lit à chaque tour (un `CLAUDE.md` existant y est fusionné, et reste lu quand il n'y a pas d'`AGENTS.md`) |
| `plan: où sont définies les routes HTTP ?` | Une question en lecture seule |
| `renomme parseArgs en parseCliArgs` | En mode `default`, le REPL demande avant chaque modification : `[y] once / [s] session / [n] no` |
| `/mode acceptEdits` puis `ajoute un test pour parseCliArgs` | Les modifications passent sans demander pour la session ; une commande demande toujours |
| `/diff`, `/commit`, `/review` | Les flux de travail git sur le projet |
| `/context`, `/compact`, `/usage` | La fenêtre de contexte et la session |
| `/exit` | Quitter |

Le texte saisi sans `/` initial est envoyé à `/assistant`. La liste complète : [Commandes](commands.md).

Un seul tour s'exécute à la fois. Une ligne tapée pendant un tour l'attend : l'invite répond `Queued [t2] behind t1.`,
la liste des tâches montre la ligne comme `queued behind t1`, et la ligne devient le tour suivant quand celui-ci se
termine (`Launching queued [t2]: <la ligne>`), dans l'ordre de saisie. Un tour qui se termine sur l'approbation d'un plan
retient les lignes tapées entre-temps jusqu'à ce que le plan soit exécuté. `/cancel --ticket=t2` retire une ligne en
attente. Trois lignes attendent au plus : une quatrième est refusée (`Rejected: queue of 3 line(s) of 'assistant' is
full.`).

`Esc Esc` arrête le tour en cours, `/cancel --ticket=t1` aussi ; l'un et l'autre peuvent faire perdre toutes les
lignes qui attendent : le runtime libère la place du tour
avant que le travail du tour arrêté soit terminé, si bien que chaque ligne en attente est lancée aussitôt et refusée
avec `the turn stopped (t1) is still ending: this line was not sent. Type it again once that turn has ended.` Le texte
de chaque ligne refusée reste sur sa ligne `Launching queued [t2]: …`, à copier et retaper.

- Sur un terminal, le REPL est une TUI en deux volets : la transcription, l'invite, et dessous la liste des tâches
  (`↓` ou `F4`) qui nomme les commandes en arrière-plan (`/dev-batches`, `/analyze`).
- Une invite est la conversation : son texte, ses appels d'outils, ses diffs et ses approbations arrivent sur
  l'écran `main`, et la liste reste vide tant qu'aucune commande ne tourne à côté.
- Chaque tâche a son écran : sélectionner la ligne d'une tâche montre ses lignes, sélectionner `main` celles de
  l'invite, où restent les lignes de lancement et de fin de chaque tâche.
- La tâche sélectionnée est aussi la destinataire du prochain message.
- Une tâche finie quitte la liste avec son écran, sauf si vous lisez cet écran : elle reste alors, avec `✔
  finished`, `✗ failed` ou `⊘ cancelled` et sa durée, jusqu'à ce que vous le quittiez.
- `orkeon-code -- --ui plain` écrit un seul flux à la place, les lignes d'une tâche préfixées de son ticket (`[t1]
  `).

## 5. Optionnel : la transcription de la parole

Pour confier à l'assistant une note vocale, une réunion enregistrée ou un enregistrement d'écran commenté à la
voix, en mode tool ou source :

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh                # uv, once
mkdir -p ~/audio                                                # the folder of your audio and video files
WHISPER_MODEL=small bash scripts/whisper-mcp-smoke.sh --tts    # resolves the server's environment, Piper included, downloads the model, checks a 5 s sample
export ORKEON_CODE_AUDIO_DIR=~/audio
./orkeon-code --mode tool --workspace ~/src/my-project          # or --mode source; the banner shows an "audio" line
```

puis, dans le REPL : `/transcribe --list`, puis `/transcribe daily.m4a --then "list the tasks I mention"`. Avec
`ORKEON_CODE_VOICE=1` exportée aussi, `/voice` dicte une requête et `/say` lit la dernière réponse à voix haute.
Détails, modèles, backends et comment le modèle appelle les outils lui-même :
[Voix](speech.md#transcription-de-la-parole).

## Ce que l'agent écrit dans votre projet

- Outre les changements que vous demandez : `AGENTS.md` (`/init`), `.orkeon/config.json` (`/config`),
  `.orkeon/agents.json` (`/agents`) et `.git/ORKEON_COMMITMSG` (`/commit` y écrit le message pour `git commit -F`;
  git ne le suit pas ; dans un worktree lié, dont le `.git` est un fichier, le message va dans
  `.orkeon/ORKEON_COMMITMSG`, supprimé après le commit).
- Le workflow dev ajoute `.orkeon/dev/` (les fichiers d'état et les journaux de chaque travail), le dossier de
  travail (`workbench/` par défaut, `dev.workDir` : specs, plans, fiches de lot, verdicts), `.orkeon/worktrees/`
  (les worktrees des lots ; `<dépôt>/.orkeon/worktrees/` dans un dossier de plusieurs dépôts), `.orkeon/dev-learn-state.json` (`/dev-learn`) et le dossier de la [mémoire
  partagée](shared-memory.md) (`.orkeon/memory/` sauf si `memory.dir` en nomme un autre).
- Le runtime note le modèle d'embeddings dont viennent les vecteurs du RAG, et refuse de démarrer quand il change
  jusqu'à ce que le fichier soit supprimé. Les lanceurs posent ce fichier à côté des manifestes du RAG, dans
  `/output/rag/embedding-fingerprint.json` du répertoire d'état, pas dans le projet (`Orkeon:Embeddings:FingerprintPath`
  en nomme un autre ; un `.orkeon/embedding-fingerprint.json` laissé par un lanceur plus ancien peut être supprimé).
  Le runtime écrit aussi `.orkeon/state` (les points de reprise et les questions
  gardées d'une exécution, seulement avec `Orkeon:Checkpointing:Enabled`, éteint dans tous les exemples ; Orkeon
  #299).
- Les scripts de hook que vous écrivez (`.orkeon/hooks/` dans les [exemples](hooks.md)) sont les vôtres.
- Ajoutez `.orkeon/` et `workbench/` au `.gitignore` du projet si vous ne voulez pas les partager : `/dev-status`
  avertit tant qu'ils ne sont pas ignorés. Dans un dossier de plusieurs dépôts, chaque dépôt doit ignorer les deux,
  puisque les worktrees de ses lots en sont amorcés : une ligne `.orkeon/` et une ligne `workbench/` dans
  `<dépôt>/.git/info/exclude` ([configuration](configuration.md#un-dossier-de-plusieurs-dépôts)). `/dev-status`
  ne peut pas le vérifier là ; `/dev-batches` s'arrête tant que chaque dépôt n'ignore pas les deux.
- Une mémoire partagée destinée à l'équipe va dans un dossier suivi (`memory.dir`, `docs/memory` par exemple).
- Les transcriptions vont dans le dossier d'état (`.crew-output/transcripts` dans un clone,
  `~/.orkeon-code/projects/<projet>/transcripts` une fois installé), jamais dans le projet.
- La conversation y est gardée aussi après chaque tour et quand le REPL finit ([Sessions](configuration.md#sessions)
  : `--continue` la ramène).
- Le mode de session (`/mode`) et les règles de permission sont gardés en mémoire et finissent avec le REPL.

## Dépannage

- **Toutes les réponses sont vides** : le fichier de settings n'a pas de section `Llm`, ou aucune clé n'atteint le
  runtime. Le lanceur avertit des deux au démarrage.
- **Le tour attend sur `approve <tool>? [y] once / [s] session / [n] no`** : le mode vous interroge sur cet appel ;
  répondez sur la ligne suivante. `acceptEdits:` ou `/mode acceptEdits` arrête les questions sur les modifications,
  et une règle d'autorisation celles sur les appels qu'elle couvre ([Permissions](permissions.md)). La question
  d'une commande en arrière-plan se lit `approve <tool> for [t1]? …`, s'affiche dans la ligne de statut, sur la
  ligne de la tâche et, dans la TUI, sur l'écran montré quelle que soit la tâche qui la pose, et se répond aussi
  depuis l'invite principale.
- **Toutes les commandes shell échouent avec une erreur de confinement** : `Orkeon:Tools:Shell:Confinement:Mode`
  vaut `Auto` (le défaut quand les settings omettent la clé) ou `Bubblewrap`, et la commande ne peut pas être confinée
  (`bwrap` absent ou incapable de créer ses espaces de noms). Installez bubblewrap, ou mettez le mode à `None` comme
  les exemples ([SECURITY.md](../../SECURITY.md)).
- **Pas de ligne `audio` dans la bannière, ou `no registered tool 'transcribe_audio'`** : le lanceur dit pourquoi au
  démarrage (uv absent, un serveur `whisper` dans le fichier de settings, mode docker). Un serveur qui ne peut pas
  démarrer coûte une ligne `fail:` qui le nomme ; `bash scripts/whisper-mcp-smoke.sh` le lance seul
  ([mcp/whisper/README.md](../../mcp/whisper/README.md#troubleshooting)).
  `MCP server 'whisper' could not be connected: MCP server 'whisper' gave no answer within 30 s (MCP:Servers:whisper:ConnectTimeout).` veut dire que le script smoke ci-dessus a
  été sauté : le premier `uv run` résout l'environnement du serveur en quelques minutes, et le REPL attend 30 s
  (`MCP:Servers:whisper:ConnectTimeout` dans les settings attend plus longtemps).
- **Une commande manque** : le chargeur garde au plus `Orkeon:Cli:ScriptCommands:MaxScripts` commandes (200 par
  défaut). `bash scripts/smoke-runtime.sh` vérifie que chaque commande se charge.
- **Le REPL refuse un montage et quitte au démarrage** : il refuse un montage sur `/sandbox`, `/credentials`,
  `/cli-commands...` ou `/crews...`, et une racine montée deux fois. Le lanceur monte `/workspace`, `/output`, `/tmp`,
  `/user-config`, `/sessions`, `/session-history` et `/memory`, plus `/audio` et `/transcripts` quand la transcription est
  active, et démarre le REPL depuis le projet avec `ORKEON_ALLOW_EXTERNAL_MOUNTS=1` : vérifiez les arguments
  `--mount` passés après `--` et les `Orkeon:FileSystem:Mounts` du fichier de settings.
