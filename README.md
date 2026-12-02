# RISING — 1.4
Application de suivi et programmation du street lifting All4. Site statique en français, responsive, sans compte ni dépendance externe.

## GitHub Pages
1. Créer un dépôt GitHub nommé `Rising`.
2. Décompresser l'archive et déposer **les fichiers à la racine** du dépôt (index.html doit être à la racine).
3. Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.
4. Ouvrir l'adresse fournie par GitHub Pages, typiquement `https://<pseudo>.github.io/Rising/`.
5. Sur téléphone, ajouter le site à l'écran d'accueil si le navigateur le permet. Après un premier chargement réussi, l'app dispose d'un cache hors connexion sur HTTPS.

## Utilisation
- Réglages : 1RM, poids de corps, incréments, objectifs, date cible et contenu des blocs modifiables. Par défaut : 30 novembre 2026 → 13 février 2027, All4 355 kg / cible 400 kg, SBD 410 kg.
- Échéances : ajouter, modifier et supprimer plusieurs compétitions ou objectifs intermédiaires. Le bouton Cibler recalcule les phases autour de la compétition choisie ; les autres objectifs restent informatifs. Les seuils de phases sont modifiables dans Réglages.
- Séances complètes : montées en gamme calculées pour chaque mouvement, échauffements à cocher, singles, back-offs force et volume ; bench/deadlift en rotation. Les échauffements ne comptent pas dans le tonnage du journal.
- Tentatives facultatives : après un single maîtrisé, une proposition de montée à ~97 % puis, si la marge le permet, de nouveau PR. Maximum deux ajouts par mouvement et par séance, avant les back-offs ; désactivés dans les 14 derniers jours. Possibilité de refuser ou retirer une tentative non enregistrée. Les records sont confirmés manuellement. Aucun max obligatoire.
- Séances : toutes les séries sont affichées en cartes compactes. Cocher une série valide la charge et les répétitions affichées ; toucher la charge permet de la modifier. Le RPE peut être renseigné avant ou après, et une série sans RPE ne déclenche pas d’autorégulation ou de proposition de record. Chaque validation démarre le chrono de repos ; toucher le temps permet également un départ manuel. Pause, reprise, +30 s et arrêt sont disponibles ; le temps est calculé par échéance réelle et sauvegardé localement. Les alertes sonores ou vibratoires en arrière-plan ne sont pas garanties par le navigateur. Une série validée peut être retirée puis ressaisie. La première validation fige la prescription de la séance pour conserver l'historique.
- Journal : filtres par mouvement, volume, estimation Epley (1–10 reps), validation manuelle d'un nouveau record depuis un single supérieur au record en cours, export CSV.
- Le mode compétition déroule les phases selon la date ; le mode développement fonctionne sans échéance. Aucune semaine de deload forcée. Autorégulation bornée basée sur les derniers blocs complets du même type (RPE et reps) ; après deux expositions difficiles, réduction du volume de ce bloc. Le sommeil et la fatigue sont enregistrés pour l'analyse, pas comme contrôleurs automatiques. Les tentatives maximales ne sont jamais imposées.
- La charge est calculée sur PDC + lest pour les mouvements lestés, uniquement sur la barre pour les autres. Le pas par défaut est 1,25 kg au muscle-up et 2,5 kg ailleurs. Le taper réduit les séries et exclut le SBD secondaire.

## Sauvegarde
Les données sont privées au navigateur/appareil via localStorage. Elles ne sont pas synchronisées avec GitHub, ni entre téléphone et PC. Export JSON dans Réglages pour sauvegarder et transférer ; import JSON remplace les données après confirmation. L'effacement des données navigateur efface le journal local. GitHub Pages est un hébergement public du code, pas des données d'entraînement.

## Validation scientifique
Les sources et les limites sont disponibles dans Réglages → Méthode et sources. Les règles numériques sont des choix de conception à affiner sur le suivi individuel, non une méthode validée spécifiquement en All4. Le logiciel n'est pas un dispositif de diagnostic médical.

## Tests du moteur
`node tests.js` (Node.js). Pour visualiser en local : `python -m http.server 8000`, puis ouvrir `http://localhost:8000`.

## Séance en direct (1.3)
Dans Séances, ouvrir un entraînement et utiliser Lancer la séance. La durée totale et le compteur de repos restent visibles dans le bandeau inférieur, y compris avant la première série. Cocher une série démarre la séance si nécessaire et le repos prévu. Pause, reprise et fin de séance sont enregistrées localement ; une seule séance peut être active. Les données existantes sont conservées. Le bouton 3 min lance un repos manuel. Le cache PWA est versionné sans effacer le journal.

## Accessoires (1.4)
Neuf blocs complémentaires après les mouvements principaux : lundi rowing avec appui thoracique, curl marteau, rotation externe ; mardi hack squat et leg curl assis ; jeudi rotation externe et push-up plus ; samedi leg extension et Pallof press. Introduction progressive à partir du 2 décembre 2026 : une série par bloc durant 14 jours, puis deux séries sur les quatre priorités pendant 14 jours, puis deux séries par bloc (9, 13 et 18 séries sur une semaine complète hors peaking). Une série par bloc en peaking, aucun accessoire en taper. Début et activation réglables ; chaque exercice peut être désactivé séparément, charges de départ et incréments configurables. Les charges initiales sont à renseigner, aucun 1RM d'accessoire. Après un bloc complet, augmenter les répétitions si le RPE le permet ; augmenter la charge quand toutes les séries atteignent le haut de la fourchette avec RPE suffisant, sinon maintenir ou réduire. Les séries sans RPE ne déclenchent pas de hausse. Push-up plus au poids du corps. Charge par côté pour les exercices unilatéraux et curl marteau. Les accessoires sont enregistrés dans le journal et l'export, sans estimation de 1RM ni PR. Les séances déjà figées restent inchangées. Les accessoires sont facultatifs selon la récupération et ne constituent pas une rééducation ni une garantie contre les blessures.
