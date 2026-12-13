// Données de jeu : armes, spécialités, ennemis, mission.
export const M = 1.25; // mètres par tuile

// portee en tuiles, cadence en secondes entre deux tirs, bruit = rayon d'alerte en tuiles
export const ARMES = {
  carabine: { nom: 'Carabine', degats: 30, cadence: .34, precision: .86, portee: 18, bruit: 13 },
  pm: { nom: 'Pistolet-mitrailleur', degats: 19, cadence: .13, precision: .74, portee: 12, bruit: 11, rafale: 3 },
  precision: { nom: 'Fusil de précision', degats: 95, cadence: 1.7, precision: .97, portee: 28, bruit: 16 },
  pistolet: { nom: 'Pistolet', degats: 24, cadence: .45, precision: .78, portee: 13, bruit: 10 },
  pompe: { nom: 'Fusil à pompe', degats: 55, cadence: .95, precision: .85, portee: 7, bruit: 13 },
  pompe_scie: { nom: 'Fusil à canon scié', degats: 42, cadence: 1.1, precision: .7, portee: 6, bruit: 13 },
  ak: { nom: "Fusil d'assaut", degats: 21, cadence: .16, precision: .55, portee: 15, bruit: 14, rafale: 3 },
  mitrailleuse: { nom: 'Mitrailleuse', degats: 17, cadence: .09, precision: .42, portee: 16, bruit: 16, rafale: 6 },
  chasse: { nom: 'Fusil de chasse', degats: 60, cadence: 2.1, precision: .82, portee: 22, bruit: 15 },
  revolver_or: { nom: 'Revolver doré', degats: 36, cadence: .8, precision: .72, portee: 12, bruit: 11 },
};

// Spécialités de l'équipe (8 au choix, 4 partent en mission)
export const EQUIPE = {
  chef: { nom: 'Cpt. Moreau', role: "Chef d'équipe", accent: '#f2c14e', flash: 2, charges: 0, sommation: .15, coupDePied: .65,
    talent: 'Sommations plus efficaces (+15 %). Porte une radio et 2 grenades flash.' },
  assaut: { nom: 'Sgt. Diallo', role: 'Assaut', accent: '#e63946', flash: 4, charges: 0, sommation: 0, coupDePied: .9,
    talent: '4 grenades flash. Enfonce les portes du premier coup ou presque (90 %).' },
  tireur_elite: { nom: 'Lt. Novak', role: "Tireur d'élite", accent: '#52b788', flash: 0, charges: 0, sommation: 0, coupDePied: .6,
    talent: 'Fusil de précision : très longue portée, un tir suffit presque toujours.' },
  bouclier: { nom: 'Sgt. Okafor', role: 'Bouclier', accent: '#4ea8de', flash: 1, charges: 0, sommation: 0, coupDePied: .8, bouclier: true, vitesse: .85, pv: 120, barricades: 2,
    talent: 'Bouclier balistique : arrête presque tous les tirs venant de face. Plus lent. Porte 2 barricades déployables.' },
  medecin: { nom: 'Dr. Lefèvre', role: 'Médecin', accent: '#ffffff', flash: 1, charges: 0, sommation: 0, coupDePied: .6, soin: true,
    talent: 'Soigne les blessés et relève les équipiers à terre.' },
  technicien: { nom: 'Cpl. Brunet', role: 'Technicien', accent: '#f4a261', flash: 1, charges: 3, sommation: 0, coupDePied: .7, barricades: 1,
    talent: '3 charges explosives : ouvrent toutes les portes, même la salle forte, et sonnent ceux derrière. 1 barricade déployable.' },
  negociateur: { nom: 'Insp. Haddad', role: 'Négociateur', accent: '#9b5de5', flash: 0, charges: 0, sommation: .35, coupDePied: .55,
    talent: 'Sommations bien plus efficaces (+35 %) : idéal pour arrêter les suspects vivants.' },
  maitre_chien: { nom: 'Agt. Roussel', role: 'Maître-chien', accent: '#2ec4b6', flash: 0, charges: 0, sommation: .05, coupDePied: .65, chien: true,
    talent: 'Accompagné de Rex, le chien K9, qui plaque les suspects armés proches.' },
};
export const EQUIPE_DEFAUT = ['chef', 'assaut', 'bouclier', 'technicien'];

// moral : chance de base de se rendre à une sommation ; reaction : délai avant le premier tir (s)
export const ENNEMIS = {
  braqueur_pistolet: { nom: 'Braqueur', pv: 90, moral: .38, reaction: .9 },
  braqueur_pompe: { nom: 'Braqueur au fusil à pompe', pv: 100, moral: .2, reaction: .75, executeur: true },
  braqueur_fusil: { nom: 'Braqueur au fusil', pv: 100, moral: .18, reaction: .7 },
  mitrailleur: { nom: 'Mitrailleur', pv: 170, moral: .04, reaction: 1.1 },
  tireur_ennemi: { nom: 'Tireur embusqué', pv: 90, moral: .16, reaction: .65 },
  chef_gang: { nom: 'Chef du gang', pv: 110, moral: .14, reaction: .8, executeur: true, chef: true },
};
export const CIVILS = {
  otage: { nom: 'Otage' }, employe: { nom: 'Employé' }, directeur: { nom: 'Directeur', code: true }, vigile: { nom: 'Vigile' },
};

export const VITESSE = { marche: 1.75, course: 3.4, ennemi: 1.1, civil: 1.6 }; // tuiles / s

