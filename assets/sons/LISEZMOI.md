# Sons enregistrés

Par défaut, le jeu synthétise tous ses sons. Pour utiliser de vrais enregistrements :

1. Téléchargez un pack libre de droits, par exemple **The Free Firearm Sound Library** (licence CC0 : aucune
   obligation, usage commercial autorisé) : https://opengameart.org/content/the-free-firearm-sound-library
2. Copiez les fichiers voulus dans `assets/sons/armes/` (ou un autre sous-dossier).
3. Dans `sons.json`, listez-les sous la bonne clé, par exemple :
   `"pistolet": ["armes/glock_1.wav", "armes/glock_2.wav"]`
4. Relancez la mission : chaque clé avec au moins un fichier remplace le son synthétisé.

Clés des armes : `pistolet`, `revolver_or`, `pm` (pistolet-mitrailleur), `carabine`, `ak`, `mitrailleuse`,
`precision`, `chasse`, `pompe`, `pompe_scie`.
Autres : `impact_beton`, `impact_metal`, `impact_bois`, `impact_chair`, `verre`, `douille`, `explosion`,
`flashbang`, `porte_enfoncee`, `menottes`.

Conseils : coupez le silence au début des fichiers (sinon le son arrive en retard), préférez des tirs « secs »
(sans longue réverbération : le jeu ajoute l'écho de la pièce), et mettez 2 à 4 variantes par arme.
Vérifiez la licence de tout pack avant de l'utiliser.
