---
title: Mettre à jour et supprimer HeyGM
description: Comment chaque type d’installation reçoit une nouvelle version stable, et comment supprimer HeyGM en gardant votre travail enregistré.
---

HeyGM recherche une nouvelle version stable toutes les quelques heures.
La recherche ne télécharge rien, et rien ne s’installe tant que vous ne l’avez pas choisi.
Une mise à jour garde votre travail enregistré.

## Quand une nouvelle version est disponible {#when-a-new-version-is-out}

Un bouton rond avec une flèche vers le bas apparaît en haut à droite de la fenêtre.
Laissez le pointeur dessus pour lire « Mise à jour disponible » et le numéro de la nouvelle version, et appuyez dessus pour voir quoi faire ensuite.
Réglages → **Général** affiche la même chose, sous **Version**.

Pour vérifier vous-même, utilisez l’un de ces moyens :

- **Rechercher les mises à jour** sous **Version** dans Réglages → **Général**.
- **Rechercher les mises à jour** dans la recherche de commandes.
- Sur un Mac, **Rechercher les mises à jour…** dans le menu HeyGM.

La suite dépend de la façon dont vous avez installé HeyGM.

## Une copie pour Mac depuis la page de téléchargement {#a-mac-copy-from-the-downloads-page}

1. Appuyez sur **Mettre à jour et redémarrer**.
2. HeyGM télécharge la nouvelle version et vérifie sa somme de contrôle et sa signature Apple.
3. Il enregistre le travail de votre équipage.
   Le travail en cours termine d’abord ce qu’il exécute, donc rien n’est perdu.
4. HeyGM redémarre sur la nouvelle version et reprend le travail que la mise à jour a mis en pause.

Pendant qu’il attend le travail en cours, **Mettre à jour plus tard** laisse la mise à jour de côté jusqu’à ce que vous la choisissiez de nouveau.
Votre travail continue.

Si du travail tourne encore après 2 minutes, HeyGM l’arrête là où il en est et met à jour.
Ce travail reprend après le redémarrage.

Si HeyGM n’a pas pu finir de redémarrer, le bouton indique **Redémarrer**.
Appuyez de nouveau dessus une fois votre travail en cours arrêté.

HeyGM ne se met à jour que depuis Applications.
S’il s’exécute depuis l’image disque, faites-le glisser dans Applications, éjectez l’image disque et ouvrez la copie dans Applications.

## Une copie pour Mac depuis Homebrew {#a-mac-copy-from-homebrew}

Une copie installée avec Homebrew se met à jour avec Homebrew.
L’avis affiche la commande, avec **Copier la commande** :

```sh wrap
brew update && brew upgrade --cask tedsimonian/tap/heygm
```

Exécutez-la dans Terminal.
Homebrew quitte HeyGM pendant qu’il le remplace, alors rouvrez HeyGM quand il a terminé.

## Linux {#linux}

- **Ubuntu, Debian, Fedora et openSUSE**, depuis le paquet .deb ou .rpm : appuyez sur **Installer**.
  HeyGM télécharge la nouvelle version, la vérifie, enregistre le travail de votre équipage et demande votre mot de passe, puis redémarre.
  Pour qu’il ne demande plus votre mot de passe, cochez une fois **Désormais, installer les mises à jour sans mot de passe** à côté d’**Installer**.
  Votre mot de passe est demandé cette seule fois, puis les mises à jour suivantes s’installent sans mot de passe, aussi depuis un autre ordinateur et sur un ordinateur que vous avez ajouté.
  Sur un ordinateur sans écran, exécutez une fois, dans un terminal sur place, la ligne que Réglages → **Général** affiche sous **Version**, avec **Copier la ligne**.
  **Désactiver** sous **Version** redemande le mot de passe dès la prochaine mise à jour, et supprimer HeyGM retire l’autorisation.
- **Une AppImage** : appuyez sur **Installer**.
  HeyGM remplace le fichier AppImage par la nouvelle version et redémarre, sans mot de passe.
  Il doit pouvoir modifier le dossier où se trouve l’AppImage.
- **Arch, Omarchy et NixOS** se mettent à jour avec leur propre gestionnaire de paquets.
  L’avis affiche la commande, avec **Copier la commande** ; exécutez-la dans un terminal.

Si l’installation ne peut pas aboutir, rien ne change et le travail de votre équipage continue.
L’avis affiche alors une commande qui installe la même version à la main.

## Windows {#windows}

1. Appuyez sur **Mettre à jour et redémarrer**.
2. HeyGM télécharge le nouveau programme d’installation, vérifie sa somme de contrôle et enregistre le travail de votre équipage.
3. HeyGM se ferme, le programme d’installation le remplace, et HeyGM se rouvre sur la nouvelle version.

Si l’installation ne peut pas aboutir, rien ne change et le travail de votre équipage continue.

## Stable ou alpha {#stable-or-alpha}

Réglages → **Général** a une ligne **Canal de mise à jour** sous **Version** sur une copie Mac de la page de téléchargement, sous Windows et sous Linux depuis le paquet .deb ou .rpm ou une AppImage.
**Stable** suit les versions publiées, et **Alpha** inclut les versions précoces.
Changer de canal n’installe jamais une version plus ancienne : sur une alpha plus récente que la dernière stable, **Stable** attend la prochaine stable.
Une copie de Homebrew, Arch, Omarchy ou NixOS suit le canal que son paquet a installé.

## Vos autres ordinateurs et votre téléphone {#your-other-computers-and-your-phone}

Un ordinateur que vous avez ajouté se met à jour depuis l’ordinateur où vit votre second.
Quand il se connecte sur une version plus ancienne, il reçoit de lui-même la version de cet ordinateur.
Son travail en cours est d’abord enregistré, puis reprend.
Quand il ne peut pas se mettre à jour de lui-même, par exemple parce que la mise à jour demande un mot de passe là-bas, une carte vous le demande à la place.
Un ordinateur Ubuntu ou Fedora dont les mises à jour s’installent sans mot de passe, comme sous Linux plus haut, se met à jour de lui-même.
Tant qu’il n’est pas à jour, une tâche qui a besoin de la version plus récente là-bas attend : elle reste ouverte, l’Activité indique une fois qu’elle attend la mise à jour de cet ordinateur, et elle reprend d’elle-même dès qu’il est à jour.
Dans Réglages → **Appareils**, un ordinateur sur une autre version affiche **Aligner** sur sa ligne.
Appuyez dessus pour l’amener à la version de l’ordinateur où vit votre second, qu’elle soit plus récente ou plus ancienne.

L’app ouverte sur un ordinateur qui pilote votre second suit la même version.
Quand elle est plus ancienne, elle récupère cette version d’elle-même, et redémarre dessus dès que personne ne l’utilise là-bas.
Sa ligne dans Réglages → **Appareils** indique où elle en est, et **Mettre à jour l’app** récupère la version tout de suite.
Les mots tapés là-bas et pas encore envoyés retiennent le redémarrage jusqu’à ce qu’ils soient envoyés ou effacés.
Une copie venue de Homebrew lance sa mise à niveau Homebrew dès que Homebrew propose cette version, et un AppImage remplace son fichier.
Sur un PC Windows, le travail garde sa propre copie d’HeyGM, à part de l’app installée, dès sa première mise à jour ; l’app y lance ensuite son programme d’installation, et ce travail continue de tourner.
Quand cette app ne peut pas se mettre à jour d’elle-même, comme une copie venue d’un paquet .deb ou .rpm, qui demande un mot de passe, sa ligne et une carte disent quoi faire là-bas.

Sur un ordinateur qui pilote votre second, les mises à jour commencent par l’ordinateur où vit votre second, puisque chaque autre ordinateur suit ensuite sa version.
À la fin de Réglages → **Général**, la zone des mises à jour commence par la ligne de cet ordinateur, marquée **Second** : sa version, où en est sa mise à jour et quand il a vérifié pour la dernière fois.
**Rechercher les mises à jour** à côté vérifie maintenant pour cet ordinateur, tout comme **Rechercher les mises à jour** dans la recherche de commandes, **Rechercher les mises à jour…** dans le menu HeyGM et le bouton rond en haut à droite.
Quand il a une mise à jour prête, appuyez sur **Mettre à jour** suivi de son nom.
HeyGM vérifie encore une fois, puis demande d’abord : il nomme la version, les ordinateurs qui le suivent, le travail en cours qui se termine avant le redémarrage, et précise que quelqu’un doit se trouver devant cet ordinateur si la nouvelle version ne démarre pas.
Pendant que ce travail s’enregistre, **Mettre à jour plus tard** laisse la mise à jour de côté.
En dessous, une ligne pour chacun de vos autres ordinateurs montre sa version et où il en est pour la suivre ; l’ordinateur devant lequel vous êtes est marqué **Cet ordinateur**, et un ordinateur qui a besoin de vous sur place propose **Ouvrir Appareils**.
Sur l’ordinateur devant lequel vous êtes, **Canal de mise à jour** règle le canal de l’ordinateur où vit votre second, que suit chaque autre ordinateur.
L’ordinateur devant lequel vous êtes ne propose ni n’installe jamais une version plus récente que celle de l’ordinateur où vit votre second.
Votre téléphone peut aussi rechercher cette mise à jour et la lancer, après vous avoir demandé d’abord.
Voir [Vos autres ordinateurs](/fr/your-other-computers/) et [iPhone et iPad](/fr/iphone-and-ipad/).

## Supprimer HeyGM {#remove-heygm}

Supprimer l’app laisse votre travail enregistré en place, donc réinstaller HeyGM reprend là où vous vous étiez arrêté.
Si l’ordinateur dont vous le supprimez exécute le travail d’un autre, appuyez d’abord sur **Quitter** dans Réglages → **Appareils**.

- **Une copie pour Mac depuis la page de téléchargement** : quittez HeyGM et déplacez-le d’Applications vers la Corbeille.
- **Une copie pour Mac depuis Homebrew** : exécutez `brew uninstall --cask heygm` dans Terminal.
  N’ajoutez jamais `--zap` : cela supprime votre travail enregistré.
- **Linux** : supprimez le paquet avec l’installateur de logiciels ou le gestionnaire de paquets qui a servi à l’installer.
  Pour une AppImage, supprimez le fichier.
- **Windows** : dans Paramètres Windows → **Applications** → **Applications installées**, choisissez **Désinstaller** dans le menu d’HeyGM.

Votre travail enregistré reste dans `~/Library/Application Support/heygm` sur un Mac, dans `~/.config/heygm` sous Linux, et dans `%APPDATA%\heygm` sous Windows.

### Ce qui supprime votre travail enregistré {#what-deletes-your-saved-work}

Ces actions suppriment ce dossier, et ce qu’HeyGM y gardait disparaît avec lui :

- `brew uninstall --zap`.
- Une app de désinstallation qui supprime aussi les fichiers de support d’une app.
- Placer le dossier lui-même dans la Corbeille, ou le supprimer.
- **Réinitialiser HeyGM**, qui sert à repartir de zéro : voir [Réinitialiser HeyGM](#reset-heygm).

Sur un ordinateur qui exécute le travail d’un autre, ce dossier contient la clé propre à l’ordinateur, ses copies de travail et les fichiers de ses tâches.
Sans lui, l’ordinateur rejoint de nouveau comme une nouvelle entrée, et le travail qu’il n’avait pas rapporté reste perdu.
Voir [Un ordinateur apparaît deux fois](/fr/troubleshooting/#a-computer-is-listed-twice).

## Réinitialiser HeyGM {#reset-heygm}

**Réinitialiser HeyGM**, une ligne de Réglages → **Général**, remet HeyGM sur l’ordinateur que vous utilisez dans l’état où il était juste après l’installation, et garde l’app.
Il supprime tout ce qu’HeyGM garde sur cet ordinateur-là, y compris les tâches, les connexions, les Secrets, les réglages et les appareils jumelés.
Les projets dans vos propres dossiers gardent tous leurs fichiers et commits.
Pour effacer seulement les tâches, utilisez **Effacer les données des tâches**, la ligne juste au-dessus.

1. Appuyez sur **Réinitialiser**.
   HeyGM indique ce qu’il supprime et combien de tâches ouvertes s’arrêtent.
2. Appuyez sur **Réinitialiser HeyGM**, ou sur **Tout garder** pour ne rien changer.
3. Confirmez que c’est bien vous, comme votre ordinateur le demande, par exemple avec Touch ID ou votre mot de passe.
4. HeyGM se ferme, puis s’ouvre sur l’écran d’accueil comme s’il venait d’être installé.

Un ordinateur qui exécute le travail d’un autre quitte cet autre ordinateur lors de sa réinitialisation.
Sur un ordinateur qui pilote votre second, la ligne réinitialise HeyGM sur les deux ordinateurs : celui-ci, et l’ordinateur où vit votre second.
Si ce dernier ne répond pas, rien n’est réinitialisé, ni sur l’un ni sur l’autre.

Quand HeyGM ne peut pas s’ouvrir, vous pouvez quand même le réinitialiser : voir [HeyGM n’a pas pu démarrer](/fr/troubleshooting/#heygm-could-not-start).
