# Data Lab

Site statique qui raconte les études de données de ce dépôt, avec des graphiques interactifs (Observable Plot) recalculés dans le navigateur.

- `index.html` : accueil, une carte et une couleur par étude.
- `marche-emploi/` : étude 01, en 7 chapitres + méthode. `data.json` est produit par `build_data.py` depuis `01-marche-emploi-data/data/clean/`.
- `assets/` : styles, polices, bibliothèques (d3, Observable Plot) copiées localement.

Mettre à jour les données : `python datalab/build_data.py`, puis pousser. Déployé sur Vercel (dossier racine du projet : `datalab`).
