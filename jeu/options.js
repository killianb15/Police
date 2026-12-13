// Options du joueur (qualité graphique, vitesse de la caméra…), gardées dans le navigateur.
const CLE = 'options_jeu';
export const DEFAUT = { qualite: 'haute', etiquettes: true, vitesseCamera: 1, difficulte: 'normal', volume: .7, resolutionAuto: true, miniCarte: true, intro: true };
export const QUALITES = {
  haute: { nom: 'Haute', ratio: 2, ombres: 2048, douces: true, aa: true },
  moyenne: { nom: 'Moyenne', ratio: 1.25, ombres: 1024, douces: false, aa: true },
  basse: { nom: 'Basse (PC modeste)', ratio: 1, ombres: 0, douces: false, aa: false },
};
export function lireOptions() {
  try { return { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch { return { ...DEFAUT }; }
}
export function ecrireOptions(o) { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch { /* stockage indisponible */ } }
