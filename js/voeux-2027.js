// Carte de vœux 2027 : visible jusqu'au 31 janvier 2027 inclus (heure de Paris), puis masquée sans rien publier.
// Chargé sans defer dans le <head> pour que la page s'affiche directement dans le bon état.
if (Date.now() < Date.parse('2027-02-01T00:00:00+01:00')) document.documentElement.classList.add('voeux-actif');
