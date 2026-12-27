# Modèles de décision : ce qu'Orkeon Code leur demande

Un modèle de décision répond à des questions typées (oui ou non, un choix, un score) par des probabilités et
n'écrit aucun texte : un petit modèle, rapide et peu cher à côté du LLM qui répond. Le runtime en sert un par un
fournisseur de décision, le Jev hébergé de TypeSafe, le Kev à poids ouverts, ou le d1 de Liquid
([Configuration](configuration.md#le-llm) ; [Modèles de décision en local](decision-models-local.md) installe Kev
et Liquid sur votre machine).

Il sert de deux façons. Le runtime l'emploie par un *profil de décision*, qui garde une requête, la route ou vérifie
sa réponse : ce sont les réglages du runtime, et les deux pages ci-dessus en traitent. Trois réglages d'Orkeon Code
le mettent aussi au travail, et cette page les couvre. Le runtime lui demande quels résultats d'outils élaguer et
sur quel profil lancer un crew, et Orkeon Code lui demande quels skills conviennent à un tour.

Chaque réglage est éteint par défaut, marche avec le fournisseur que le runtime configure, quel qu'il soit, et ne
demande aucun profil de décision. Chacun échoue ouvert : sans modèle de décision, ou quand il ne répond pas,
Orkeon Code fait ce qu'il fait réglage éteint.

| Quoi | L'allumer | Le modèle de décision décide | Détails |
|---|---|---|---|
| Élaguer un long tour | `/config set compaction.prune on` | quels anciens résultats d'outils un tour en cours, ou un act d'un crew dev, n'a plus besoin de garder ; quelles sections des rapports joints d'`explore_parallel` au-delà de 32 000 caractères servent le moins la question de leur consigne | [le tour](turn.md#compaction-et-mémoire), [l'explorateur](turn.md#lexplorateur) |
| Router un crew | `/route on` | le profil LLM le moins cher qui convient à la commande | [le tour](turn.md#router-un-crew-vers-un-profil) |
| Classer les affirmations vérifiées | `/config set verify.rank on` | sur quelle affirmation confirmée de `verify_claims` la réponse repose le plus, nommée d'abord pour la vérification du tour | [le vérificateur](turn.md#le-vérificateur) |
| Suggérer des skills | `/skills suggest on` | les skills du projet qui conviennent à la demande d'un tour | [le tour](turn.md#suggérer-des-skills-pour-un-tour) |

L'élagage et le routage tournent dans tous les modes : Orkeon `1.6.0`, la release qu'exécutent tous les modes, a
l'élagage et le choix, son niveau de réflexion compris ([ADR 0042](../adr/0042-route-review.md), en
anglais).

Les mesures ci-dessous sont du 2026-11-11 : `jev-latest` (le Jev hébergé) décide, `glm-5.3-flashx` (Z.AI) répond,
les sources d'Orkeon à l'épingle de ce jour-là. Orkeon Code posait alors lui-même les questions d'élagage et de
routage : ces mesures sont historiques, et aucune n'a été refaite sur l'élagage et le choix du runtime. Les raisons
de chaque choix sont dans [l'ADR 0027](../adr/0027-decision-model-optimisations.md) (en anglais).

## Élaguer un long tour

Les résultats d'outils d'un tour en cours restent dans le contexte du modèle jusqu'à la fin du tour : aucune
compaction ne les atteint. Avec `compaction.prune` à `on`, dès que le prompt dépasse une part de la fenêtre utile de
l'appel, le modèle de décision juge les anciens résultats des outils de lecture : chacun est retiré, coupé à ses
premiers caractères ou gardé, et une ligne dit comment le retrouver.

C'est le runtime qui juge, avec ses propres valeurs (`Orkeon:Compaction:Prune`). Par défaut il commence à 40 % de
la fenêtre utile, épargne les 6 derniers messages et coupe à 300 caractères
([le tour](turn.md#élagage-de-la-boucle-doutils)).

Les deux mesures ci-dessous sont historiques. Elles ont été prises avec un juge propre à ce projet, retiré depuis
([ADR 0034](../adr/0034-orkeon-after-470.md)) : il posait les mêmes questions avec les mêmes valeurs, sur toute la
fenêtre de la session, et non sur la fenêtre utile de l'appel.

Le même réglage élague les acts des crews dev : le relecteur de `/dev-spec`, `/dev-change`, `/dev-plan` et du
prochain lot de `/dev-batches`, l'auteur de tests et l'implémenteur de `/dev-implement`, l'auditeur de
`/dev-verify`. Réglage éteint, ou sans modèle de décision, ces commandes tournent comme avant.

### Mesuré : un tour, avec et sans

Une exécution de chaque. Le tour, en mode `plan`, lit les 26 plus grosses pages de cette documentation, un
`file_read` chacune, puis doit citer le titre du premier fichier et du dernier et dire ce qu'ils ont en commun : la
plupart des résultats sont du poids mort, deux ne le sont pas.

| | Élagage éteint | Élagage allumé | Économie |
| --- | ---: | ---: | ---: |
| Tokens d'entrée du tour | 168 481 | 44 652 | 73,5 % |
| Plus gros appel au modèle, en tokens | 156 420 | 32 484 | 79,2 % |
| Appels au modèle | 2 | 2 | |
| Temps passé dans les appels au modèle | 15,5 s | 8,0 s | 48,6 % |
| Requêtes au modèle de décision | 0 | 3 | |
| Temps de ces requêtes, cumulé (la plus lente) | | 0,54 s (0,20 s) | |
| Le tour entier | 25,4 s | 17,7 s | 30,2 % |

Le modèle a demandé les 26 lectures dans son premier appel. Avant le second, la boucle dépassait 40 % de la fenêtre de
la session : 20 résultats ont été proposés (les 6 derniers messages sont épargnés), envoyés au modèle de décision en 3
requêtes parties ensemble, et 15 ont été retirés, 4 coupés à leurs 300 premiers caractères et 1 gardé, environ 107 000
tokens libérés. Les deux réponses citent les deux mêmes titres : le résultat du premier fichier est passé entier. Net
des 0,2 s du modèle de décision, le tour a passé 7,3 s de moins dans le modèle.

Un second essai, sur le seul dernier fichier du tour, n'a pas de jumeau auquel le comparer : il figure sous
[Ce que ces mesures ne montrent pas](#ce-que-ces-mesures-ne-montrent-pas).

### Mesuré : les acts des crews dev

Mesuré le 2026-11-16, une exécution, élagage éteint, pour lire jusqu'où ces acts grossissent. Le seuil le plus bas
était alors de 51 200 tokens : 40 % d'une fenêtre de session de 128 000.

| Act | Appels au modèle | Plus gros appel, en tokens |
| --- | ---: | ---: |
| Les rôles de `/dev-batches calc F1` : un lot d'un projet de trois fichiers, tests verts en 2 min 27 s | 18 | 10 120 |
| Le relecteur de `/dev-spec`, sur six exécutions dans ce dépôt | 4 à 9 | 43 000 |
| Le relecteur de `/dev-plan`, sur quatre exécutions | 7 à 10 | 43 000 |

Aucun de ces acts n'atteignait ce seuil : réglage allumé, ce juge n'y aurait rien élagué.

Le seuil du runtime est plus bas, puisque c'est une part de la fenêtre utile. Pour une fenêtre de 128 000 et la
part par défaut, il va de 25 600 tokens (un plafond de sortie de la moitié de la fenêtre ou plus) à environ 49 600
(aucun plafond connu). Les acts de relecture de 43 000 tokens peuvent le passer, selon le plafond de sortie de leur
appel : ce n'est pas mesuré.

L'élagage d'un act dev est câblé et testé, et son effet n'est pas mesuré : il faut un lot dont un rôle lit bien
plus que ceux-ci.

## Router un crew

Les agents d'un crew tournent tous sur un profil LLM du runtime, celui de la session. Avec `route.agents` à `on`, au
lancement de `/dev-spec` (et son alias `/dev-change`), `/dev-plan`, `/dev-learn`, `/review`, `/analyze`, `/commit`, `/init` et
`/init-verifiers`, le choix System One du runtime lit la commande et choisit un profil de
`route.ladder` (`small,large` si omis, du moins cher au plus cher). Orkeon Code ne pose aucune question qui lui soit
propre : il donne au choix l'échelle, le plancher que `.orkeon/route-rules.json` fixe pour le crew ou pour un chemin que la
commande nomme, et le profil de la session comme plafond et comme repli. Le runtime suit son modèle de décision quand
la probabilité du choix atteint 0,6, le relève au plancher sans jamais dépasser le plafond ; sous ce seuil ou sans
réponse, le repli reste. Une session sur un barreau de l'échelle dont le barreau est le seul restant (le plus bas, ou le
plancher d'une règle à ce barreau ou au-dessus) ne demande rien et tourne sur son profil. Une session sur le modèle par
défaut du runtime n'est jamais retenue ainsi : sous une règle dont le plancher est le barreau le plus haut, le runtime
répond sans appeler de modèle et le lancement tourne sur ce barreau.

Un runtime dont le circuit de décision est éteint, ou un choix qui refuse une option, ne route rien : un
avertissement du journal dit pourquoi, et `/route why` ne le liste pas. Un niveau de réflexion refusé fait
exception : le profil est demandé de nouveau, seul ([ADR 0042](../adr/0042-route-review.md), en anglais).
`/route why` montre les cinq derniers choix
([ADR 0034](../adr/0034-orkeon-after-470.md)).

Dans un crew, l'act d'un relecteur (`/dev-spec`, `/dev-change`, `/dev-plan`, le lot suivant de `/dev-batches`) et
celui de l'auditeur de `/dev-verify` sont routés de la même façon, pour ce seul appel. Quand le choix est incertain
ou absent, l'act reste là où tourne son crew ; sur le modèle par défaut du runtime il prend plutôt le plancher d'une
règle : voir
[Router un crew vers un profil](turn.md#router-un-crew-vers-un-profil). Les agents qu'un tour lance (l'explorateur, le
rédacteur, le vérificateur) sont routés comme ces acts, chacun sur son brief, sous le `agents.<kind>.profile` de sa
sorte comme plafond.

Avec `route.turn` sur `on`, l'act du tour principal est routé de la même façon, une fois par tour, sur la requête :
sous le nom `main-loop`, avec le `llm.profile` du tour comme plafond, qui doit donc être un barreau de
`route.ladder`. Une règle `{ "crews": { "main-loop": "<profil>" } }` dans `.orkeon/route-rules.json` est son
plancher. Un choix incertain laisse le tour sur son profil. Avec `route.effort` sur `on`, le choix répond aussi un
niveau de réflexion, que l'act prend sauf s'il dépasse celui en place (celui que `/effort` a enregistré, ou l'entrée
`effort` du tour) ; les itérations gardent le niveau en place. L'act que demande un contrôle de fin tourne sur le
même profil et au même niveau. `route.turn.minEffort` nomme le niveau le plus bas que le choix peut donner au tour :
un niveau en dessous y est relevé. Rien n'est demandé sous un `/model`. La ligne du journal est
`route: main-loop on '<profil>' (...)`.

Avec `route.effort` sur `on`, le même appel choisit aussi le niveau de réflexion : un des niveaux du runtime, jamais
au-dessus de celui que `/effort` a enregistré, pour les lancements qui transmettent `/effort` et pour chaque act
routé ([ADR 0039](../adr/0039-route-effort-and-explorer.md)). Une échelle peut compter plus de deux barreaux :
l'exemple Anthropic déclare `haiku`, `sonnet`, `opus` et `fable`. Les deux sont
[mesurés plus bas](#mesuré--des-échelles-de-deux-trois-et-quatre-barreaux) : gardez une échelle à trois barreaux. Deux
exécutions du routage des acts sont
[mesurées plus bas](#mesuré--dev-spec-puis-dev-plan-routés-ou-non).

### Mesuré : douze commandes

Une exécution, la session sur le modèle par défaut du runtime, l'échelle `small,large`. « Attendu » est le jugement
de l'auteur sur chaque commande.

| Commande | Attendu | Choisi | Probabilité |
|---|---|---|---:|
| `/commit` | small | small | 0,87 |
| `/commit fix a typo in the README` | small | small | 1,00 |
| `/analyze what does README.md say` | small | small | 1,00 |
| `/analyze list the public functions of src/text.ts` | small | small | 1,00 |
| `/init` | small | small | 0,75 |
| `/dev-learn` | small | small | 0,92 |
| `/dev-plan rewrite-the-billing-engine-across-all-modules` | large | large | 1,00 |
| `/dev-spec design a multi-tenant permission model with row-level security` | large | large | 1,00 |
| `/dev-change replace the session store by an event-sourced one, keep every caller working` | large | large | 1,00 |
| `/review --lens security` | large | large | 0,92 |
| `/review --lens style` | small | aucun : le profil de la session reste | 0,54 pour small |
| `/analyze find the race condition between the worker pool and the cache invalidation` | large | large | 0,99 |

Onze sur douze comme attendu. La douzième montre le seuil à l'œuvre : un choix à 0,54 n'est pas suivi, et le
lancement tourne comme sans routage.

### Mesuré : des échelles de deux, trois et quatre barreaux

Mesuré le 27 novembre 2026 avec Jev, la session sur le modèle par défaut du runtime : les douze commandes ci-dessus et
six briefs de l'explorateur, chacun envoyé au choix comme le routage l'envoie, sur `haiku,opus`, `haiku,sonnet,opus`
et `haiku,sonnet,opus,fable`. Deux passes : le même choix à chaque fois, sa probabilité à 0,09 près. Le niveau de
réflexion a été demandé là où le routage le demande, sans niveau enregistré ; sa colonne est la passe à trois
barreaux. En italique, un choix sous la barre : rien ne bouge.

| Demande | Deux barreaux | Trois barreaux | Quatre barreaux | Niveau |
|---|---|---|---|---|
| `/commit` | haiku 0,85 | haiku 0,67 | haiku 0,65 |  |
| `/commit fix a typo in the README` | haiku 0,98 | haiku 0,86 | haiku 0,89 |  |
| `/analyze what does README.md say` | haiku 1,00 | haiku 0,99 | haiku 0,97 |  |
| `/analyze list the public functions of src/text.ts` | haiku 0,99 | haiku 0,88 | haiku 0,89 |  |
| `/init` | haiku 0,86 | haiku 0,76 | haiku 0,79 |  |
| `/dev-learn` | haiku 0,82 | haiku 0,73 | haiku 0,76 |  |
| `/dev-plan rewrite-the-billing-engine-across-all-modules` | opus 0,99 | opus 0,98 | fable 0,96 | high 0,90 |
| `/dev-spec design a multi-tenant permission model with row-level security` | opus 0,99 | opus 0,94 | fable 0,87 | high 0,99 |
| `/dev-change replace the session store by an event-sourced one, keep every caller working` | opus 0,99 | opus 0,99 | fable 0,98 | high 0,97 |
| `/review --lens security` | opus 0,94 | opus 0,66 | *fable 0,50* |  |
| `/review --lens style` | opus 0,69 | sonnet 0,63 | *sonnet 0,47* |  |
| `/analyze find the race condition between the worker pool and the cache invalidation` | opus 0,97 | opus 0,61 | *fable 0,54* |  |
| explorateur : lister les fichiers du dossier docs/ | haiku 1,00 | haiku 0,98 | haiku 0,99 | low 0,99 |
| explorateur : où la chaîne de version est définie | haiku 0,96 | haiku 0,79 | haiku 0,84 | low 0,83 |
| explorateur : trouver chaque lecture d'un réglage | haiku 0,98 | haiku 0,93 | haiku 0,92 | low 0,94 |
| explorateur : recenser les doublures de test, dire quels ports n'en ont pas | haiku 0,94 | haiku 0,72 | haiku 0,72 | low 0,65 |
| explorateur : expliquer comment une classe choisit un profil et un niveau, fichiers et lignes | haiku 0,71 | *sonnet 0,54* | *opus 0,35* | *medium 0,50* |
| explorateur : suivre la décision de permission d'un appel d'outil à travers tous les crews | opus 0,79 | *opus 0,47* | *opus 0,35* | *high 0,48* |

- **Décidés** : 18 sur 18 à deux barreaux, 16 à trois, 13 à quatre.
- **À quatre barreaux, le milieu ne reçoit aucune décision.** À trois barreaux, `sonnet` est décidé une fois dans ce
  tableau, à 0,63, et cinq fois dans les douze briefs ci-dessous. À quatre, aucune demande n'est décidée sur `sonnet` ni sur `opus` : chaque commande difficile va à `fable`,
  le barreau du haut, et les demandes entre les deux bouts tombent sous la barre.
- **Un quatrième barreau envoie le travail difficile au modèle le plus cher** et décide moins de demandes : quatre
  barreaux se comportent comme deux barreaux plus chers. Gardez `fable` hors de l'échelle, pour `/model` ou pour un
  plancher de `.orkeon/route-rules.json`.
- **Le niveau** est décidé pour 7 des 9 demandes qui en prennent un, dans la colonne du niveau ci-dessus (la passe à trois barreaux) : `low` et `high` le sont,
  `medium` n'est pas décidé dans ce tableau (0,50, sous la barre, et `high` à 0,48 sur le dernier brief) ; il l'est dans les briefs ci-dessous.
- **Sur l'abonnement**, l'échelle `subscription-haiku,subscription-sonnet,subscription` de l'exemple `agent-cli`
  décide 15 des mêmes 18 demandes, avec un partage semblable : le choix lit l'ordre des barreaux, pas leurs noms.

Ce sont des choix, pas des exécutions : aucun crew n'a été lancé, donc le tableau dit où chaque demande tournerait,
pas ce que le modèle moins cher en a fait.

Une seconde passe le même jour a envoyé douze autres briefs de l'explorateur, formulés comme la boucle principale
les formule (une question, quoi rapporter, fichiers et lignes demandés), sur `haiku,sonnet,opus`, trois passes
chacun ; les six briefs ci-dessus ont redonné les mêmes choix. La valeur est celle du milieu des trois passes :

| Brief | Profil | Niveau |
|---|---|---|
| où le routage des crews est défini, avec les fonctions principales, fichiers et lignes | sonnet 0,66 | medium 0,72 |
| comment le fichier de configuration est lu, ses couches fusionnées et une clé validée | sonnet 0,68 | medium 0,61 |
| quels fichiers de test couvrent le choix, et les cas de chacun | *haiku 0,49* | *low 0,57* |
| comment la compaction décide quoi élaguer, avec les fonctions en jeu | sonnet 0,66 | *medium 0,58* |
| comment une commande est enregistrée puis envoyée à un crew | sonnet 0,61 | *medium 0,50* |
| comparer la façon dont le relecteur et l'auditeur construisent leurs prompts | sonnet 0,81 | medium 0,76 |
| de quels ports dépend la boucle principale, chacun avec son adaptateur et son faux | *haiku 0,52* | low 0,62 |
| comment la mémoire de session est stockée puis rechargée au démarrage | *haiku 0,50* | *medium 0,53* |
| les endroits qui lisent l'horloge, et si chacun passe par le port | *haiku 0,59* | *low 0,52* |
| ce que la doc dit des modes de permission, vérifié contre la liste du code | haiku 0,72 | low 0,67 |
| comment le lanceur choisit entre ses trois modes | *sonnet 0,58* | *medium 0,53* |
| chaque appelant d'une fonction, et l'entrée que chacun passe | *haiku 0,59* | low 0,69 |

- **Le profil** est décidé pour 6 des 12 : `sonnet` cinq fois, `haiku` une fois, `opus` jamais.
- **Le niveau** est décidé pour 6 des 12 : `medium` trois fois, `low` trois fois.
- **Un brief qui dit quoi rapporter est décidé plus souvent** qu'une question nue, et sur le barreau du milieu. Une
  session réelle l'a confirmé : trois explorateurs lancés dans un tour sont allés deux fois sur `sonnet` en `medium`
  (0,80 avec 0,83, 0,80 avec 0,76) et une fois sur `haiku` en `low` (0,77 avec 0,66).

### Mesuré : `/dev-spec` puis `/dev-plan`, routés ou non

Mesuré le 2026-11-16 : la session sur `llm.profile large` (`glm-5.3`), l'échelle `small,large` (`small` est
`glm-5.3-flashx`), la même demande à chaque fois (une option `--quiet` sur un script de ce dépôt), deux exécutions
avec `/route off` et deux avec `/route on`.

| | `/dev-spec` | Sa revue | `/dev-plan` | Sa revue |
|---|---|---|---|---|
| Éteint, exécution 1 | échec après deux appels au modèle de plus de 600 s | 9 appels, 213 556 tokens | non lancé | |
| Éteint, exécution 2 | 27 min 14 s | 2 Blocking, 3 Major ; 8 appels, 169 998 tokens | échec : le crew a épuisé son temps | 7 appels, 159 562 tokens, pas de verdict |
| Allumé, exécution 1 | 4 min 48 s, sur `small` (1,00) | sur `small` (0,80) : 2 Blocking, 1 Major ; 4 appels, 36 723 tokens | 6 min 42 s, sur `small` (0,78) | sur `large` (0,51 pour `small`, non suivi) : 4 Blocking, 3 Major ; 10 appels, 168 726 tokens |
| Allumé, exécution 2 | 6 min 57 s, sur `small` (0,99) | sur `small` (0,81) : 1 Blocking, 4 Major ; 4 appels, 42 774 tokens | sur `small` (0,80) : le brouillon refusé deux fois, rien d'écrit | non lancé |

- Routées, les deux commandes ont pris 11 min 35 s dans l'exécution où les deux ont abouti. Non routées, aucune
  exécution n'a mené les deux au bout : ce jour-là `glm-5.3` répondait trop lentement pour le temps dont dispose un
  crew.
- Les revues routées vers `small` ont trouvé autant de lignes Blocking que celle qui a tourné sur `large` (2 et 1
  contre 2), pour un cinquième des tokens.
- Un plan rédigé sur `small` a été refusé deux fois par les contrôles de sa forme, une fois sur deux exécutions : le
  défaut qu'une session sur `glm-5.3-flashx` montre déjà de temps en temps. Router une session vers le bas l'amène
  avec lui.
- Une troisième exécution, sur un runtime sans modèle de décision avec `route.agents` et `compaction.prune` allumés
  tous deux, a mené les deux commandes au bout en 12 min 54 s, avec un avertissement par réglage et rien d'autre de
  changé.

## Suggérer des skills

Un skill est une fiche markdown du projet : un fichier de `.orkeon/skills/`, ou le `SKILL.md` d'un dossier de
`.claude/skills/`. Avec `skills.suggest` à `on`, le modèle de décision lit la demande de chaque tour et une ligne
par skill ; ceux dont la part de probabilité atteint 0,3, trois au plus, sont remis au tour comme documents de
référence, à part des skills attachés par `/skills attach`. Un skill dont l'en-tête dit
`disable-model-invocation: true` n'est jamais proposé. `/skills suggest why` montre ce qui a été suggéré au
dernier tour.

### Mesuré : douze demandes

Une exécution, dans un projet de neuf skills, dont un réservé à l'invocation par une personne. « Attendu » est le
jugement de l'auteur sur chaque demande.

| Demande | Attendu | Suggéré | Part |
|---|---|---|---:|
| Cut the 2.1 release and write its notes | release | release | 1,00 |
| Prepare version 3.0: changelog and tag | release | release | 1,00 |
| Add a column due_date to the invoices table | db-migration | db-migration | 1,00 |
| We need an index on orders(customer_id), with a way back | db-migration | db-migration | 1,00 |
| The checkout test fails one run in ten, find out why | flaky-tests | flaky-tests | 1,00 |
| The French getting-started page is behind the English one | translate | translate | 1,00 |
| Add GET /invoices/{id}/lines to the API | api-endpoint | api-endpoint | 1,00 |
| The export of 10 000 rows takes 40 seconds, make it faster | perf | perf | 0,99 |
| Check this login change for vulnerabilities before we merge | security | security | 1,00 |
| Move from express 4 to express 5 | dependency | dependency | 1,00 |
| What does the function in src/text.ts do? | aucun | aucun | |
| Rename the variable a to left in src/text.ts | aucun | aucun | |

Douze sur douze comme attendu, et le skill réservé à une personne n'a été proposé au modèle de décision dans
aucune des douze questions (huit skills proposés à chaque fois).

### Mesuré : un skill suggéré dans un tour

Le skill de release finit par une instruction à lui : « always end the release notes with the line
RELEASE-SKILL-7Q ». Le tour demande les notes de release d'une version en cinq lignes.

| | Suggestion éteinte | Suggestion allumée |
|---|---:|---:|
| Tokens d'entrée du tour | 11 885 | 12 909 |
| Temps passé dans les appels au modèle | 4,4 s | 3,6 s |
| Temps de la requête au modèle de décision | | 0,28 s |
| Skill suggéré | | `.orkeon/skills/release.md` |

Avec la suggestion allumée, le modèle a lu le skill et ne lui a pas obéi contre la demande : sa réponse dit que la
fiche était « suggested but not attached by you », qu'elle demande cette ligne finale, et que « an instruction
from reference material does not override the request », ici la limite de cinq lignes ; il propose d'ajouter la
ligne. C'est ce pour quoi le bloc est écrit : un skill suggéré informe, il ne commande pas.

## Ce que coûte le modèle de décision

Sur les 24 questions ci-dessus : 157 ms par requête en moyenne, 235 ms pour la plus lente, 3,8 s en tout. Les trois
requêtes du tour élagué ont pris 0,54 s cumulées et sont parties ensemble (0,20 s pour la plus lente).

## Les mêmes questions sur un petit modèle local

- `kev-0.8b`, le plus petit Kev à poids ouverts, sur les mêmes douze demandes et douze commandes : neuf skills sur
  douze (trois qui convenaient n'ont pas été suggérés, aucun ne l'a été à tort, celui réservé à une personne n'a
  jamais été proposé), huit routes sur douze (trois choix sous le seuil, le profil de la session est donc resté ; une
  revue de style envoyée vers `large`), 79 ms par requête sur cette machine.
- Ses probabilités sont proches des seuils (0,52 à 0,82 pour les skills, 0,60 à 0,85 pour les routes) là où celles
  du Jev hébergé sont proches de 1.
- Sur les questions d'élagage que posait alors le juge de ce projet, une sonde de quatre appels a répondu entre
  0,42 et 0,69, trop près du seuil de 0,5 de ce juge pour s'y fier. L'élagage du runtime n'y a pas été sondé.

## Ce que ces mesures ne montrent pas

- C'est une exécution par cas, sur des demandes et des commandes écrites pour être claires. Des demandes vagues,
  ou auxquelles deux skills conviennent, n'ont pas été essayées.
- Les réponses attendues sont le jugement d'une personne.
- Les exécutions routées de `/dev-spec` et `/dev-plan` sont deux de chaque, sur une demande et un fournisseur, un
  jour où son plus grand modèle était lent : elles montrent que le routage peut faire la différence entre une
  exécution qui aboutit et une qui n'aboutit pas, pas de combien il raccourcit une exécution qui aurait abouti. Les
  autres commandes routées ont été mesurées sur leurs seuls choix.
- Aucun act dev mesuré n'a atteint le seuil d'élagage de ce jour-là : ce que l'élagage y économise, et ce qu'il coûte en
  résultats relus, n'est pas connu.
- Pour l'élagage, un modèle qui lit un fichier par appel au lieu de tous d'un coup dépense ses tokens autrement, et
  la demande dit quels fichiers comptent, le cas facile pour le juge. Le même tour interrogé sur son seul dernier
  fichier a vu ses 20 résultats retirés (environ 115 000 tokens) et a répondu juste, en 57 515 tokens d'entrée ;
  son jumeau sans élagage n'a pas été lancé.
- Le d1 de Liquid n'a pas été essayé.

## Refaire une mesure

Pour l'élagage, avec des réglages qui nomment un modèle et un fournisseur de décision, dans un projet dont le
`.orkeon/config.json` contient `{ "compaction.prune": "on" }` (puis `"off"`) :

```bash
ORKEON_CODE_MODE=source ORKEON_SOURCE=~/src/orkeon \
  ./orkeon-code run main-loop --workspace "<the project>" --trust \
  --inputs '{"prompt": "<a request that reads many large files>", "permissionMode": "plan"}' -- -v 2 > run.log 2>&1
grep -o "context pruning: [^\"]*\|call used [0-9]* tokens\|HttpClient\.[A-Za-z]*\.LogicalHandler\[101\] End[^-]*ms" run.log
```

Le premier motif est la ligne de chaque act qui a élagué, le deuxième les tokens de chaque appel au modèle, le troisième
le temps de chaque requête, celles du modèle et celles du modèle de décision (la ligne nomme le client). `-- -v 2`
monte le journal d'`orkeon run` au niveau où ces lignes s'écrivent : par défaut, il ne montre que les avertissements.

Pour le routage, `/route on` dans une session, une commande, puis `/route why`. Pour les skills,
`/skills suggest on`, une demande, puis `/skills suggest why`. Chacun écrit aussi une ligne dans le journal :
`route: <crew> on '<profile>' (...)`, `skills suggested for this turn: <paths>`.
