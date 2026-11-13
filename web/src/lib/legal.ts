/**
 * Informations légales affichées sur les pages Mentions légales et Confidentialité.
 * À tenir à jour : l'éditeur (la personne qui publie Numori), le contact et l'hébergeur.
 */
export const LEGAL = {
  /** nom et prénom de l'éditeur, ou nom de l'entreprise une fois créée */
  editor: "Mehdi MENDI",
  /** adresse de contact pour les questions et les demandes sur les données */
  contact: "contact.numori@gmail.com",
  /** numéro SIRET, une fois l'entreprise créée (vide sinon) */
  siret: "",
  host: {
    name: "IONOS SARL",
    address: "7 place de la Gare, 57200 Sarreguemines, France",
    site: "https://www.ionos.fr",
  },
  /** date de la dernière mise à jour des deux pages */
  updated: "13 novembre 2026",
};

export const legalReady = () => LEGAL.editor !== "À compléter" && LEGAL.contact !== "À compléter";
