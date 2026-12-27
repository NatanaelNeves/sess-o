// Cada emoção da noite é o Lumi sentindo aquilo (as poses já existem no kit).
const CARAS = {
  romantica: "apaixonado",
  engracada: "rindo",
  choramos: "chorando_emocao",
  tensa: "escondido_cortina",
  favorita: "segurando_estrela",
  surpreendente: "surpreso",
  aconchego: "abracando_coracao",
  dormimos: "dormindo",
};
export const caraDaEmocao = id => CARAS[id] || "feliz";
