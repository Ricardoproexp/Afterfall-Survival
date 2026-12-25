// Content database: items, weapons, loot tables, recipes, buildables, zombie
// archetypes, traits, names, dispatches and radio traffic. Pure data — systems
// read from here, so adding content never requires touching the engine.

import type { Dispatch, ItemDef, ZombieType } from "./types";

export const ITEMS: Record<string, ItemDef> = {};
function def(d: ItemDef) {
  ITEMS[d.id] = d;
  return d;
}

/* ------------------------------ ARMAS BRANCAS ----------------------------- */
def({
  id: "fist", name: "Punhos", cat: "weapon", weight: 0, stack: false, desc: "Nada melhor que as próprias mãos.",
  weapon: { kind: "melee", damage: 7, range: 30, cd: 0.5, stamina: 4, noise: 6, knock: 60, reload: 0, spread: 0 },
});
def({
  id: "bat", name: "Taco de Beisebol", cat: "weapon", weight: 1.1, stack: false, color: "#b98a4a",
  desc: "Clássico. Barulhento ao acertar, mas fiável.",
  weapon: { kind: "melee", damage: 26, range: 46, cd: 0.62, stamina: 9, noise: 22, knock: 190, dur: 70, reload: 0, spread: 0 },
});
def({
  id: "pipe", name: "Bastão de Ferro", cat: "weapon", weight: 1.4, stack: false, color: "#8d9298",
  desc: "Cano pesado. Ótimo para abrir caminho.",
  weapon: { kind: "melee", damage: 30, range: 44, cd: 0.7, stamina: 11, noise: 26, knock: 230, dur: 90, reload: 0, spread: 0 },
});
def({
  id: "knife", name: "Faca de Cozinha", cat: "weapon", weight: 0.4, stack: false, color: "#c9ced4",
  desc: "Silenciosa e precisa. Exige perto.",
  weapon: { kind: "melee", damage: 18, range: 36, cd: 0.4, stamina: 5, noise: 8, knock: 50, dur: 45, reload: 0, spread: 0 },
});
def({
  id: "machete", name: "Machete", cat: "weapon", weight: 1.0, stack: false, color: "#b7bec6",
  desc: "Lâmina longa para cortar carne e mato.",
  weapon: { kind: "melee", damage: 34, range: 50, cd: 0.55, stamina: 9, noise: 14, knock: 130, dur: 60, reload: 0, spread: 0 },
});
def({
  id: "axe", name: "Machado", cat: "weapon", weight: 1.9, stack: false, color: "#9aa1a8",
  desc: "Pesado, demorado, letal. Derruba portas.",
  weapon: { kind: "melee", damage: 44, range: 48, cd: 0.85, stamina: 15, noise: 30, knock: 260, dur: 80, reload: 0, spread: 0 },
});
def({
  id: "hammer", name: "Martelo", cat: "weapon", weight: 1.2, stack: false, color: "#7f858b",
  desc: "Ferramenta de dia, arma à noite.",
  weapon: { kind: "melee", damage: 24, range: 40, cd: 0.6, stamina: 9, noise: 24, knock: 150, dur: 100, reload: 0, spread: 0 },
});
def({
  id: "shovel", name: "Pá", cat: "weapon", weight: 2.2, stack: false, color: "#8a8f7e",
  desc: "Pesada como o pecado.",
  weapon: { kind: "melee", damage: 28, range: 52, cd: 0.8, stamina: 14, noise: 20, knock: 240, dur: 110, reload: 0, spread: 0 },
});
def({
  id: "wrench", name: "Chave Inglesa", cat: "weapon", weight: 0.9, stack: false, color: "#a7adb4",
  desc: "Serve para parafusos e para crânios.",
  weapon: { kind: "melee", damage: 21, range: 38, cd: 0.5, stamina: 7, noise: 18, knock: 120, dur: 120, reload: 0, spread: 0 },
});
def({
  id: "crowbar", name: "Pé de Cabra", cat: "weapon", weight: 1.3, stack: false, color: "#a83b2a",
  desc: "Arromba portas e costelas.",
  weapon: { kind: "melee", damage: 27, range: 42, cd: 0.6, stamina: 9, noise: 20, knock: 180, dur: 130, reload: 0, spread: 0 },
});
def({
  id: "plank", name: "Tábua com Pregos", cat: "weapon", weight: 1.5, stack: false, color: "#a8823f",
  desc: "Improvisada, rústica, surpreendentemente eficaz.",
  weapon: { kind: "melee", damage: 22, range: 44, cd: 0.65, stamina: 8, noise: 16, knock: 140, dur: 25, reload: 0, spread: 0 },
});
def({
  id: "bottle", name: "Garrafa Partida", cat: "weapon", weight: 0.4, stack: false, color: "#8fa89a",
  desc: "Corta bem. Quebra depressa.",
  weapon: { kind: "melee", damage: 20, range: 34, cd: 0.45, stamina: 5, noise: 12, knock: 40, dur: 8, reload: 0, spread: 0 },
});

/* -------------------------------- ARMAS DE FOGO --------------------------- */
def({
  id: "pistol", name: "Pistola 9mm", cat: "weapon", weight: 1.0, stack: false, color: "#4c5157",
  desc: "Sidearm padrão. Discreta, comum, honesta.",
  weapon: { kind: "gun", damage: 24, range: 460, cd: 0.26, stamina: 3, noise: 74, knock: 70, ammo: "ammo9", mag: 15, reload: 1.7, spread: 0.055, dur: 400 },
});
def({
  id: "revolver", name: "Revólver .38", cat: "weapon", weight: 1.2, stack: false, color: "#5a5f66",
  desc: "Seis tiros. Cada um conta.",
  weapon: { kind: "gun", damage: 38, range: 500, cd: 0.5, stamina: 5, noise: 82, knock: 130, ammo: "ammo38", mag: 6, reload: 2.4, spread: 0.04, dur: 500 },
});
def({
  id: "shotgun", name: "Escopeta Calibre 12", cat: "weapon", weight: 3.2, stack: false, color: "#6b4a2e",
  desc: "Esvazia corredores inteiros.ouve-se a quilómetros.",
  weapon: { kind: "gun", damage: 13, range: 330, cd: 0.95, stamina: 12, noise: 96, knock: 260, ammo: "ammo12", mag: 6, reload: 3.1, spread: 0.19, pellets: 7, dur: 450 },
});
def({
  id: "hunting", name: "Espingarda de Caça", cat: "weapon", weight: 3.6, stack: false, color: "#7a5b34",
  desc: "Cano longo, um tiro certeiro.",
  weapon: { kind: "gun", damage: 74, range: 720, cd: 1.15, stamina: 12, noise: 92, knock: 220, ammo: "ammo12", mag: 2, reload: 2.6, spread: 0.02, pellets: 2, dur: 500 },
});
def({
  id: "smg", name: "Submetralhadora", cat: "weapon", weight: 2.6, stack: false, color: "#3f444a",
  desc: "Chuva de chumbo. Chama a cidade toda.",
  weapon: { kind: "gun", damage: 15, range: 420, cd: 0.085, stamina: 2, noise: 88, knock: 45, ammo: "ammo9", mag: 32, reload: 2.3, spread: 0.1, auto: true, dur: 350 },
});
def({
  id: "auto", name: "Espingarda Automática", cat: "weapon", weight: 4.0, stack: false, color: "#4a4f45",
  desc: "Assalto militar. Raro, brutal, insano em ruído.",
  weapon: { kind: "gun", damage: 30, range: 520, cd: 0.11, stamina: 4, noise: 94, knock: 90, ammo: "ammo223", mag: 30, reload: 2.6, spread: 0.07, auto: true, dur: 600 },
});
def({
  id: "rifle", name: "Rifle de Precisão", cat: "weapon", weight: 4.4, stack: false, color: "#55503f",
  desc: "Para quem sabe esperar.",
  weapon: { kind: "gun", damage: 96, range: 950, cd: 1.4, stamina: 14, noise: 98, knock: 260, ammo: "ammo223", mag: 10, reload: 3.0, spread: 0.012, dur: 700 },
});

/* --------------------------------- MUNIÇÃO -------------------------------- */
def({ id: "ammo9", name: "Munição 9mm", cat: "ammo", weight: 0.012, stack: true, desc: "Cartuchos 9×19mm." });
def({ id: "ammo38", name: "Munição .38", cat: "ammo", weight: 0.016, stack: true, desc: "Cartuchos .38 Special." });
def({ id: "ammo12", name: "Cartuchos 12", cat: "ammo", weight: 0.04, stack: true, desc: "Chumbo calibre 12." });
def({ id: "ammo223", name: "Munição .223", cat: "ammo", weight: 0.014, stack: true, desc: "Cartuchos .223 Remington." });

/* --------------------------------- COMIDA --------------------------------- */
const food = (id: string, name: string, weight: number, use: ItemDef["use"], desc: string, perish = 0) =>
  def({ id, name, cat: "food", weight, stack: true, use, desc, perish });
food("tuna", "Conserva de Atum", 0.3, { food: 34, water: 4 }, "Proteína enlatada, boa até 2040.", 43200);
food("beans", "Feijão enlatado", 0.4, { food: 40, water: 6 }, "Feijão com caldo. Abastecedor.", 43200);
food("soup", "Sopa enlatada", 0.35, { food: 30, water: 18 }, "Quente se aquecer, morna se não.", 43200);
food("pasta", "Macarrão seco", 0.5, { food: 36, water: -4 }, "Cozinhar melhora muito.", 64800);
food("bread", "Pão", 0.3, { food: 22 }, "Dura poucos dias.", 4320);
food("apple", "Maçã", 0.15, { food: 14, water: 8 }, "Crocante, ainda.", 5760);
food("banana", "Banana", 0.15, { food: 16, water: 6 }, "Energia rápida.", 4320);
food("carrot", "Cenoura", 0.15, { food: 12, water: 6 }, "Crua serve.", 7200);
food("potato", "Batata", 0.2, { food: 18 }, "Base de qualquer refeição.", 10080);
food("cheese", "Queijo", 0.2, { food: 26 }, "Gordura é ouro agora.", 10080);
food("yogurt", "Iogurte", 0.2, { food: 16, water: 6 }, "Vê a data.", 2880);
food("chocolate", "Chocolate", 0.1, { food: 18, energy: 14, morale: 4 }, "Moeda de troca entre sobreviventes.", 28800);
food("snack", "Batatas Fritas", 0.1, { food: 14, energy: 6, morale: 3 }, "Vazio, mas levanta o ânimo.", 28800);
food("meat_raw", "Carne Crua", 0.5, { food: 16, intox: 45 }, "Arriscada crua. Cozinar é melhor.", 1440);
food("meat_cooked", "Carne Cozinhada", 0.45, { food: 46, water: 4, morale: 5 }, "Refeição de verdade.", 4320);
food("fruit_can", "Fruta em Calda", 0.35, { food: 28, water: 20, morale: 6 }, "Doce. Raro.", 43200);
food("mre", "Ração de Emergência", 0.5, { food: 60, water: 10, energy: 12 }, "Militar. Dura para sempre.", 0);
food("ration", "Cerveja", 0.35, { food: 6, water: 10, stress: -14, morale: 6 }, "Alivia. Também desidrata.", 43200);

const drink = (id: string, name: string, weight: number, use: ItemDef["use"], desc: string) =>
  def({ id, name, cat: "drink", weight, stack: true, use, desc });
drink("water", "Garrafa de Água", 0.5, { water: 40, hygiene: 2 }, "O bem mais precioso.");
drink("water5", "Galão de Água 5L", 2.5, { water: 100 }, "Para o grupo inteiro.");
drink("soda", "Refrigerante", 0.35, { water: 24, energy: 10, morale: 4 }, "Açúcar é combustível.");
drink("coffee", "Café", 0.2, { water: 20, energy: 26, stress: -6 }, "Vigília garantida.");
drink("juice", "Sumo", 0.3, { water: 26, morale: 3 }, "Vitamina e moral.");
drink("booze", "Álcool", 0.4, { water: -4, stress: -22, morale: 8, intox: 25 }, "Antisséptico e consolação.");
drink("electro", "Solução de Sais", 0.3, { water: 46, energy: 8 }, "Rehidratação séria.");

/* ------------------------------- MEDICAMENTOS ----------------------------- */
def({ id: "bandage", name: "Ligadura", cat: "med", weight: 0.1, stack: true, use: { bleed: -100, hp: 6 }, desc: "Para hemorragias. Não esteriliza." });
def({ id: "gauze", name: "Compressas", cat: "med", weight: 0.08, stack: true, use: { hp: 12, bleed: -60 }, desc: "Limpa e fecha." });
def({ id: "medkit", name: "Kit Médico", cat: "med", weight: 1.0, stack: true, use: { hp: 55, bleed: -100, pain: -40, infection: -30 }, desc: "Tudo num só estojo." });
def({ id: "painkillers", name: "Analgésicos", cat: "med", weight: 0.05, stack: true, use: { pain: -70, stress: -8 }, desc: "Máscara a dor — e o problema." });
def({ id: "antibiotics", name: "Antibióticos", cat: "med", weight: 0.06, stack: true, use: { infection: -55, cure: "fever" }, desc: "Para infecções comuns." });
def({ id: "fevermed", name: "Antipirético", cat: "med", weight: 0.05, stack: true, use: { cure: "fever", hp: 4 }, desc: "Baixa a febre." });
def({ id: "splint", name: "Tala", cat: "med", weight: 0.4, stack: true, use: { pain: -30 }, desc: "Imobiliza fraturas." });
def({ id: "syringe", name: "Soro + Analgésico", cat: "med", weight: 0.2, stack: true, use: { hp: 30, energy: 25, pain: -60 }, desc: "Injeção de emergência." });
def({ id: "antiviral", name: "Antiviral Experimental", cat: "med", weight: 0.1, stack: true, use: { infection: -75 }, desc: "Contém a infecção. Não a cura." });

/* --------------------------------- MATERIAIS ------------------------------ */
const mat = (id: string, name: string, weight: number, desc: string) =>
  def({ id, name, cat: "material", weight, stack: true, desc });
mat("plank", "Tábuas", 1.2, "Madeira serrada.");
mat("nail", "Pregos", 0.02, "Punhado de pregos.");
mat("scrap", "Sucata Metálica", 0.4, "Ferro velho aproveitável.");
mat("cloth", "Tecido", 0.12, "Roupa rasgada, bandagens, ataduras.");
mat("rope", "Corda", 0.35, "Amarra tudo.");
mat("tape", "Fita Isolante", 0.08, "Conserta o mundo.");
mat("gasoline", "Galão de Gasolina", 2.2, "Combustível. Pegajoso.");
mat("oil", "Óleo de Motor", 1.0, "Para manutenção.");
mat("battery", "Bateria", 3.0, "12V. Pesada.");
mat("tire", "Pneu", 4.0, "Enorme.");
mat("wire", "Arame", 0.2, "Arame farpado ou elétrico.");
mat("plastic", "Plástico", 0.15, "Garrafas e tubos.");
mat("glass", "Vidro", 0.3, "Perigoso e útil.");
mat("brick", "Tijolo", 1.5, "Construção pesada.");
mat("cement", "Cimento", 3.0, "Saco de reboco.");
mat("alcohol", "Álcool 96°", 0.5, "Desinfeta e serve de combustível.");
mat("powder", "Pólvora", 0.1, "Para recarregar cartuchos.");
mat("can", "Lata Vazia", 0.05, "Recipientes.");
mat("spring", "Mola", 0.06, "Mecanismos.");
mat("copper", "Cobre", 0.15, "Fio condutor.");

/* --------------------------------- FERRAMENTAS ---------------------------- */
def({ id: "lanterna", name: "Lanterna", cat: "tool", weight: 0.3, stack: true, desc: "Feixe estreito. Consumo de bateria." });
def({ id: "radio", name: "Rádio Portátil", cat: "tool", weight: 0.6, stack: true, desc: "Sintoniza transmissões." });
def({ id: "repairkit", name: "Kit de Reparação", cat: "tool", weight: 1.4, stack: true, desc: "Conserta veículos e estruturas." });
def({ id: "fuelcan", name: "Bomba de Combustível", cat: "tool", weight: 1.8, stack: true, desc: "Transfere combustível." });
def({ id: "ignition", name: "Chave de Viatura", cat: "tool", weight: 0.05, stack: true, desc: "Arranca sem partir o vidro." });
def({ id: "flashlight", name: "Farol de Mão", cat: "tool", weight: 0.4, stack: true, desc: "Mais luz, mais ruído no escuro." });
def({ id: "matches", name: "Fósforos", cat: "tool", weight: 0.02, stack: true, desc: "Preciso para fogueiras." });
def({ id: "backpack", name: "Mochila de Marcha", cat: "gear", weight: 1.1, stack: false, capacity: 34, desc: "+34 kg de capacidade." });
def({ id: "packbig", name: "Mochila de Expedição", cat: "gear", weight: 1.8, stack: false, capacity: 55, desc: "+55 kg. Parece um armário." });
def({ id: "vest", name: "Colete Balístico", cat: "gear", weight: 3.5, stack: false, slot: "body", armor: 0.35, desc: "Reduz 35% do dano no torso." });
def({ id: "coat", name: "Casaco Pesado", cat: "gear", weight: 1.6, stack: false, slot: "body", desc: "Aguenta o frio da noite." });
def({ id: "boots", name: "Botas de Trabalho", cat: "gear", weight: 1.0, stack: false, slot: "feet", desc: "Pé firme, passo mais seguro." });
def({ id: "cap", name: "Boné", cat: "gear", weight: 0.2, stack: false, slot: "head", desc: "Sol e disfarce." });
def({ id: "helmet", name: "Capacete", cat: "gear", weight: 1.4, stack: false, slot: "head", armor: 0.2, desc: "Protege a caixa." });
def({ id: "goggles", name: "Óculos de Proteção", cat: "gear", weight: 0.15, stack: false, slot: "eyes", desc: "Contra poeira e vidro." });
def({ id: "key", name: "Chave", cat: "misc", weight: 0.02, stack: true, desc: "De uma porta específica." });
def({ id: "photo", name: "Fotografia", cat: "misc", weight: 0.01, stack: true, desc: "Alguém sorri para a câmara." });
def({ id: "mapitem", name: "Mapa Regional", cat: "misc", weight: 0.1, stack: true, desc: "Revela parte do mapa." });
def({ id: "battery_item", name: "Pilhas", cat: "misc", weight: 0.03, stack: true, desc: "Para lanterna e rádio." });
def({ id: "barricade_kit", name: "Kit de Barricada", cat: "material", weight: 4.5, stack: true, desc: "Usa para erguer no sítio em que estás." });
def({ id: "spike_trap", name: "Armadilha de Espinhos", cat: "material", weight: 3.5, stack: true, desc: "Usa para calhar no chão." });
def({
  id: "molotov", name: "Molotov", cat: "weapon", weight: 0.7, stack: true,
  desc: "Garrafa, álcool e um fósforo. Usa para lançar.",
  use: { morale: 2 },
});

export const CAT_LABEL: Record<string, string> = {
  weapon: "Armas", ammo: "Munição", food: "Comida", drink: "Bebidas", med: "Medicamentos",
  material: "Materiais", tool: "Ferramentas", gear: "Equipamento", misc: "Diversos",
};

/* --------------------------------- LOOT ----------------------------------- */
export interface LootEntry { id: string; qty: [number, number]; p: number; rare?: boolean }
export const LOOT: Record<string, LootEntry[]> = {
  fridge: [
    { id: "water", qty: [1, 2], p: 0.3 }, { id: "milk_placeholder_skip", qty: [1, 1], p: 0 },
    { id: "cheese", qty: [1, 1], p: 0.22 }, { id: "apple", qty: [1, 3], p: 0.24 },
    { id: "meat_raw", qty: [1, 2], p: 0.16 }, { id: "yogurt", qty: [1, 2], p: 0.18 },
    { id: "juice", qty: [1, 2], p: 0.2 }, { id: "leftovers_placeholder", qty: [1, 1], p: 0 },
    { id: "soda", qty: [1, 2], p: 0.22 }, { id: "beans", qty: [1, 1], p: 0.14 },
  ],
  cupboard: [
    { id: "pasta", qty: [1, 3], p: 0.3 }, { id: "beans", qty: [1, 3], p: 0.3 },
    { id: "soup", qty: [1, 2], p: 0.26 }, { id: "tuna", qty: [1, 2], p: 0.24 },
    { id: "salt", qty: [1, 1], p: 0 }, { id: "coffee", qty: [1, 2], p: 0.16 },
    { id: "snack", qty: [1, 3], p: 0.24 }, { id: "chocolate", qty: [1, 2], p: 0.14 },
    { id: "water", qty: [1, 1], p: 0.12 }, { id: "matches", qty: [1, 2], p: 0.1 },
  ],
  drawer: [
    { id: "cloth", qty: [1, 4], p: 0.26 }, { id: "tape", qty: [1, 2], p: 0.16 },
    { id: "photo", qty: [1, 1], p: 0.14 }, { id: "key", qty: [1, 1], p: 0.08 },
    { id: "battery_item", qty: [1, 3], p: 0.16 }, { id: "painkillers", qty: [1, 2], p: 0.12 },
    { id: "money", qty: [1, 1], p: 0 }, { id: "scrap", qty: [1, 3], p: 0.18 },
    { id: "mapitem", qty: [1, 1], p: 0.07 }, { id: "rope", qty: [1, 1], p: 0.1 },
  ],
  wardrobe: [
    { id: "cloth", qty: [2, 6], p: 0.4 }, { id: "coat", qty: [1, 1], p: 0.14 },
    { id: "boots", qty: [1, 1], p: 0.12 }, { id: "cap", qty: [1, 1], p: 0.16 },
    { id: "backpack", qty: [1, 1], p: 0.1, rare: true }, { id: "vest", qty: [1, 1], p: 0.05, rare: true },
    { id: "goggles", qty: [1, 1], p: 0.1 }, { id: "gauze", qty: [1, 2], p: 0.12 },
  ],
  shelf: [
    { id: "snack", qty: [1, 4], p: 0.3 }, { id: "soda", qty: [1, 3], p: 0.26 },
    { id: "water", qty: [1, 3], p: 0.24 }, { id: "bread", qty: [1, 2], p: 0.2 },
    { id: "fruit_can", qty: [1, 2], p: 0.16 }, { id: "mre", qty: [1, 1], p: 0.06, rare: true },
    { id: "booze", qty: [1, 2], p: 0.14 }, { id: "coffee", qty: [1, 2], p: 0.14 },
  ],
  crate: [
    { id: "plank", qty: [2, 6], p: 0.36 }, { id: "nail", qty: [4, 14], p: 0.34 },
    { id: "scrap", qty: [2, 6], p: 0.32 }, { id: "rope", qty: [1, 2], p: 0.16 },
    { id: "wire", qty: [1, 3], p: 0.18 }, { id: "brick", qty: [2, 5], p: 0.14 },
    { id: "cement", qty: [1, 2], p: 0.1 }, { id: "gasoline", qty: [1, 1], p: 0.12 },
    { id: "tape", qty: [1, 2], p: 0.16 }, { id: "oil", qty: [1, 1], p: 0.12 },
  ],
  toolbox: [
    { id: "wrench", qty: [1, 1], p: 0.3 }, { id: "hammer", qty: [1, 1], p: 0.24 },
    { id: "crowbar", qty: [1, 1], p: 0.18 }, { id: "repairkit", qty: [1, 1], p: 0.14 },
    { id: "scrap", qty: [2, 6], p: 0.4 }, { id: "tape", qty: [1, 2], p: 0.2 },
    { id: "oil", qty: [1, 2], p: 0.18 }, { id: "battery", qty: [1, 1], p: 0.1 },
  ],
  register: [
    { id: "chocolate", qty: [1, 3], p: 0.3 }, { id: "snack", qty: [1, 3], p: 0.3 },
    { id: "water", qty: [1, 2], p: 0.24 }, { id: "ammo9", qty: [3, 8], p: 0.12, rare: true },
    { id: "booze", qty: [1, 2], p: 0.16 }, { id: "photo", qty: [1, 1], p: 0.08 },
  ],
  medical: [
    { id: "bandage", qty: [1, 4], p: 0.4 }, { id: "gauze", qty: [1, 3], p: 0.34 },
    { id: "painkillers", qty: [1, 3], p: 0.3 }, { id: "antibiotics", qty: [1, 2], p: 0.22 },
    { id: "fevermed", qty: [1, 2], p: 0.22 }, { id: "syringe", qty: [1, 2], p: 0.18 },
    { id: "splint", qty: [1, 1], p: 0.14 }, { id: "medkit", qty: [1, 1], p: 0.14, rare: true },
    { id: "antiviral", qty: [1, 1], p: 0.07, rare: true },
  ],
  locker: [
    { id: "cloth", qty: [2, 5], p: 0.34 }, { id: "boots", qty: [1, 1], p: 0.16 },
    { id: "snack", qty: [1, 3], p: 0.26 }, { id: "water", qty: [1, 2], p: 0.22 },
    { id: "cap", qty: [1, 1], p: 0.16 }, { id: "gauze", qty: [1, 2], p: 0.16 },
    { id: "helmet", qty: [1, 1], p: 0.08, rare: true },
  ],
  weapon_rack: [
    { id: "bat", qty: [1, 1], p: 0.3 }, { id: "machete", qty: [1, 1], p: 0.2 },
    { id: "pistol", qty: [1, 1], p: 0.2, rare: true }, { id: "shotgun", qty: [1, 1], p: 0.14, rare: true },
    { id: "ammo9", qty: [6, 18], p: 0.3 }, { id: "ammo12", qty: [4, 12], p: 0.24 },
    { id: "axe", qty: [1, 1], p: 0.16 }, { id: "smg", qty: [1, 1], p: 0.06, rare: true },
    { id: "vest", qty: [1, 1], p: 0.12, rare: true }, { id: "ammo38", qty: [4, 10], p: 0.2 },
  ],
  military: [
    { id: "auto", qty: [1, 1], p: 0.16, rare: true }, { id: "rifle", qty: [1, 1], p: 0.12, rare: true },
    { id: "ammo223", qty: [10, 30], p: 0.4 }, { id: "ammo9", qty: [8, 20], p: 0.34 },
    { id: "vest", qty: [1, 1], p: 0.24 }, { id: "medkit", qty: [1, 1], p: 0.24 },
    { id: "mre", qty: [1, 3], p: 0.34 }, { id: "antiviral", qty: [1, 1], p: 0.1 },
    { id: "helmet", qty: [1, 1], p: 0.2 }, { id: "smg", qty: [1, 1], p: 0.12, rare: true },
  ],
  bookshelf: [
    { id: "photo", qty: [1, 1], p: 0.2 }, { id: "mapitem", qty: [1, 1], p: 0.16 },
    { id: "cloth", qty: [1, 2], p: 0.18 }, { id: "battery_item", qty: [1, 2], p: 0.14 },
    { id: "coffee", qty: [1, 1], p: 0.12 }, { id: "chocolate", qty: [1, 1], p: 0.12 },
  ],
  nightstand: [
    { id: "painkillers", qty: [1, 2], p: 0.24 }, { id: "battery_item", qty: [1, 3], p: 0.2 },
    { id: "photo", qty: [1, 1], p: 0.16 }, { id: "key", qty: [1, 1], p: 0.12 },
    { id: "chocolate", qty: [1, 2], p: 0.16 }, { id: "lanterna", qty: [1, 1], p: 0.08 },
    { id: "radio", qty: [1, 1], p: 0.06, rare: true },
  ],
  trash: [
    { id: "cloth", qty: [1, 3], p: 0.3 }, { id: "plastic", qty: [1, 4], p: 0.34 },
    { id: "can", qty: [1, 4], p: 0.3 }, { id: "glass", qty: [1, 3], p: 0.2 },
    { id: "bread", qty: [1, 1], p: 0.1 }, { id: "scrap", qty: [1, 2], p: 0.16 },
  ],
  car_trunk: [
    { id: "repairkit", qty: [1, 1], p: 0.2 }, { id: "gasoline", qty: [1, 2], p: 0.24 },
    { id: "toolbox", qty: [1, 1], p: 0 }, { id: "wrench", qty: [1, 1], p: 0.18 },
    { id: "plank", qty: [1, 4], p: 0.24 }, { id: "water", qty: [1, 3], p: 0.24 },
    { id: "tire", qty: [1, 1], p: 0.12 }, { id: "battery", qty: [1, 1], p: 0.12 },
    { id: "ammo12", qty: [4, 10], p: 0.14 }, { id: "cloth", qty: [1, 4], p: 0.26 },
  ],
  vending: [
    { id: "snack", qty: [2, 5], p: 0.5 }, { id: "soda", qty: [2, 5], p: 0.5 },
    { id: "chocolate", qty: [1, 3], p: 0.3 }, { id: "water", qty: [1, 2], p: 0.2 },
  ],
};
export const LOOT_KEYS = Object.keys(LOOT);

/* -------------------------------- RECEITAS -------------------------------- */
export interface Recipe {
  id: string; out: [string, number]; cost: [string, number][];
  bench: string; skill: "mech" | "med" | "cook" | "gun" | "build"; min: number; time: string;
}
export const RECIPES: Recipe[] = [
  { id: "r_bandage", out: ["bandage", 2], cost: [["cloth", 3]], bench: "medical", skill: "med", min: 0, time: "2 min" },
  { id: "r_medkit", out: ["medkit", 1], cost: [["cloth", 4], ["alcohol", 1], ["gauze_placeholder", 0]], bench: "medical", skill: "med", min: 35, time: "8 min" },
  { id: "r_antibiotic", out: ["antibiotics", 1], cost: [["alcohol", 1], ["cloth", 1]], bench: "medical", skill: "med", min: 55, time: "12 min" },
  { id: "r_planknail", out: ["plank", 4], cost: [["scrap", 2]], bench: "workbench", skill: "mech", min: 0, time: "5 min" },
  { id: "r_barricade", out: ["barricade_kit", 1], cost: [["plank", 6], ["nail", 12]], bench: "workbench", skill: "build", min: 0, time: "10 min" },
  { id: "r_repair", out: ["repairkit", 1], cost: [["scrap", 4], ["tape", 2], ["cloth", 2]], bench: "workbench", skill: "mech", min: 20, time: "9 min" },
  { id: "r_molotov", out: ["molotov", 2], cost: [["alcohol", 1], ["cloth", 1], ["glass", 1]], bench: "workbench", skill: "build", min: 10, time: "6 min" },
  { id: "r_trap", out: ["spike_trap", 1], cost: [["plank", 4], ["nail", 16], ["wire", 2]], bench: "workbench", skill: "build", min: 25, time: "14 min" },
  { id: "r_ammo9", out: ["ammo9", 12], cost: [["scrap", 3], ["powder", 2]], bench: "gunbench", skill: "gun", min: 40, time: "10 min" },
  { id: "r_ammo12", out: ["ammo12", 8], cost: [["scrap", 4], ["powder", 3]], bench: "gunbench", skill: "gun", min: 50, time: "12 min" },
  { id: "r_meal", out: ["meat_cooked", 2], cost: [["meat_raw", 2]], bench: "kitchen", skill: "cook", min: 0, time: "8 min" },
  { id: "r_stew", out: ["soup", 2], cost: [["potato", 2], ["carrot", 1]], bench: "kitchen", skill: "cook", min: 25, time: "12 min" },
  { id: "r_water", out: ["water", 2], cost: [["can", 2]], bench: "kitchen", skill: "cook", min: 15, time: "6 min" },
  { id: "r_torch", out: ["flashlight", 1], cost: [["battery_item", 2], ["scrap", 1], ["cloth", 1]], bench: "workbench", skill: "mech", min: 15, time: "7 min" },
];
export const BENCH_LABEL: Record<string, string> = {
  workbench: "Bancada de Ferramentas", medical: "Estação Médica", kitchen: "Cozinha",
  gunbench: "Bancada de Armas", mechanic: "Oficina", none: "Sem bancada",
};

/* ------------------------------- CONSTRUÇÃO ------------------------------- */
export interface Buildable {
  id: string; name: string; cost: [string, number][]; hp: number;
  kind: "wall" | "door" | "barricade" | "trap" | "campfire" | "box" | "bed" | "collector" | "generator" | "garden" | "light";
  desc: string; skill: number;
}
export const BUILDABLES: Buildable[] = [
  { id: "b_wall", name: "Parede de Tábuas", cost: [["plank", 6], ["nail", 10]], hp: 240, kind: "wall", desc: "Bloqueia passagem. Aguenta uma hora a sério.", skill: 0 },
  { id: "b_door", name: "Porta Reforçada", cost: [["plank", 4], ["nail", 8], ["scrap", 2]], hp: 200, kind: "door", desc: "Entrada operável para a base.", skill: 10 },
  { id: "b_barricade", name: "Barricada", cost: [["plank", 4], ["nail", 8]], hp: 160, kind: "barricade", desc: "Atrasa hordas. Barata.", skill: 0 },
  { id: "b_trap", name: "Armadilha de Espinhos", cost: [["plank", 4], ["nail", 16], ["wire", 1]], hp: 90, kind: "trap", desc: "Dano a quem passar. Barulhenta.", skill: 25 },
  { id: "b_campfire", name: "Fogueira", cost: [["plank", 2], ["scrap", 2], ["matches", 1]], hp: 80, kind: "campfire", desc: "Cozinha, aquece e acalma o grupo.", skill: 0 },
  { id: "b_box", name: "Caixa de Armazenamento", cost: [["plank", 4], ["nail", 6]], hp: 140, kind: "box", desc: "Guarda 120 kg de material.", skill: 0 },
  { id: "b_bed", name: "Cama de Campanha", cost: [["plank", 3], ["cloth", 6]], hp: 90, kind: "bed", desc: "Recupera sono e moral.", skill: 0 },
  { id: "b_collector", name: "Coletor de Água", cost: [["plank", 4], ["plastic", 6], ["tape", 2]], hp: 120, kind: "collector", desc: "Produz água com chuva e orvalho.", skill: 20 },
  { id: "b_gen", name: "Gerador", cost: [["scrap", 8], ["battery", 2], ["copper", 3]], hp: 160, kind: "generator", desc: "Energia para a base. Consome gasolina.", skill: 35 },
  { id: "b_garden", name: "Horta", cost: [["plank", 3], ["scrap", 2]], hp: 100, kind: "garden", desc: "Cresce devagar. Alimento a longo prazo.", skill: 30 },
  { id: "b_light", name: "Luz de Vigilância", cost: [["scrap", 3], ["battery_item", 2], ["copper", 2]], hp: 70, kind: "light", desc: "Ilumina a entrada. Atrai também.", skill: 15 },
];

/* -------------------------------- ZOMBIES --------------------------------- */
export const ZOMBIES: ZombieType[] = [
  { id: "shambler", name: "Zombie Comum", hp: 46, speed: 44, dmg: 9, vision: 240, hearing: 300, xp: 6, breakDoors: 0, aggro: 1, size: 1, skin: "#7f8f6a", cloth: "#4a4b45", eye: "#d8d2b0", noise: 1, desc: "Lento, persistente, sempre mais um do que parece." },
  { id: "crawler", name: "Zombie Lento", hp: 34, speed: 26, dmg: 6, vision: 170, hearing: 260, xp: 4, breakDoors: 0, aggro: 1, size: 0.9, skin: "#6f7f5e", cloth: "#3f4038", eye: "#c9c39f", noise: 1, desc: "Quase imóvel. Arrasta-se pela escuridão." },
  { id: "runner", name: "Zombie Rápido", hp: 40, speed: 118, dmg: 11, vision: 340, hearing: 380, xp: 11, breakDoors: 0, aggro: 2, size: 1, skin: "#8b9a72", cloth: "#5a4a44", eye: "#f0e08a", noise: 1.3, day: 2, desc: "Corre. Ouvem-se os passos antes de o veres." },
  { id: "brute", name: "Zombie Resistente", hp: 150, speed: 40, dmg: 24, vision: 220, hearing: 260, xp: 22, breakDoors: 1.4, aggro: 1.4, size: 1.4, skin: "#6b7a58", cloth: "#3a3c33", eye: "#e8b45a", noise: 1, day: 4, desc: "Massa pura. Parte portas à primeira." },
  { id: "screamer", name: "Zombie Gritador", hp: 52, speed: 62, dmg: 8, vision: 420, hearing: 520, xp: 14, breakDoors: 0, aggro: 1.6, size: 1.05, skin: "#93a17a", cloth: "#4d4258", eye: "#e7e2c4", noise: 2.2, day: 3, desc: "Grita e chama a cidade inteira para a festa." },
  { id: "breaker", name: "Zombie Arrombador", hp: 96, speed: 54, dmg: 16, vision: 260, hearing: 300, xp: 18, breakDoors: 2.2, aggro: 1.6, size: 1.2, skin: "#75855f", cloth: "#55452f", eye: "#f2c96b", noise: 1.2, day: 5, desc: "Bate às portas até as fazer cair." },
  { id: "stalker", name: "Zombie das Trevas", hp: 60, speed: 86, dmg: 15, vision: 520, hearing: 340, xp: 20, breakDoors: 0, aggro: 2.4, size: 1, skin: "#5b6650", cloth: "#2c2e28", eye: "#9fe07a", noise: 0.7, day: 6, desc: "Quase invisível à noite. Vê-te primeiro." },
  { id: "spitter", name: "Zombie Venenoso", hp: 58, speed: 50, dmg: 12, vision: 300, hearing: 300, xp: 16, breakDoors: 0, aggro: 1.6, size: 1.05, skin: "#8fa06a", cloth: "#46503a", eye: "#c6e07a", noise: 1.1, day: 7, desc: "Cospe de longe. Enjoa quem se aproxima." },
  { id: "armored", name: "Zombie Blindado", hp: 240, speed: 34, dmg: 26, vision: 230, hearing: 250, xp: 34, breakDoors: 1.8, aggro: 1.5, size: 1.5, skin: "#6e7a5e", cloth: "#3b4148", eye: "#ffb347", noise: 0.8, day: 9, desc: "O peso do equipamento nunca o parou." },
];
export const ZMAP: Record<string, ZombieType> = Object.fromEntries(ZOMBIES.map((z) => [z.id, z]));

/* ------------------------------ CARACTERÍSTICAS --------------------------- */
export interface Trait {
  id: string; name: string; desc: string; pos: boolean; pts: number;
  mods?: Partial<Record<string, number>>;
}
export const TRAITS: Trait[] = [
  { id: "corajoso", name: "Corajoso", pos: true, pts: 2, desc: "Medo sobe metade mais devagar." , mods: { fear: -0.5 } },
  { id: "medroso", name: "Medroso", pos: false, pts: -2, desc: "Medo acelera — mas reage mais cedo ao perigo.", mods: { fear: 0.6, perception: 15 } },
  { id: "inteligente", name: "Inteligente", pos: true, pts: 3, desc: "+25% de experiência em tudo.", mods: { xp: 0.25 } },
  { id: "desconfiado", name: "Desconfiado", pos: false, pts: -1, desc: "Recrutar exige mais confiança; armadilhas +20%.", mods: { recruit: -15, trap: 0.2 } },
  { id: "generoso", name: "Generoso", pos: true, pts: 2, desc: "O grupo ganha moral perto dele.", mods: { aura: 6 } },
  { id: "egoista", name: "Egoísta", pos: false, pts: -2, desc: "Divide mal a comida; moral do grupo cai.", mods: { aura: -6 } },
  { id: "forte", name: "Forte", pos: true, pts: 3, desc: "+3 Força, +20% dano corpo a corpo.", mods: { str: 3, melee: 0.2 } },
  { id: "fraco", name: "Fraco", pos: false, pts: -2, desc: "-3 Força, menos capacidade de carga.", mods: { str: -3 } },
  { id: "pacifista", name: "Pacifista", pos: false, pts: -1, desc: "-25% dano com armas de fogo; moral recupera-se melhor.", mods: { gun: -0.25, morale: 0.15 } },
  { id: "agressivo", name: "Agressivo", pos: true, pts: 2, desc: "+25% dano branco; matar acalma-o.", mods: { melee: 0.25, stressKill: -0.5 } },
  { id: "medico", name: "Médico", pos: true, pts: 3, desc: "Tratamentos +60% eficazes; começa com competência.", mods: { med: 30, heal: 0.6 } },
  { id: "mecanico", name: "Mecânico", pos: true, pts: 3, desc: "Consertos e veículos muito melhores.", mods: { mech: 30, repair: 0.5 } },
  { id: "cozinheiro", name: "Bom Cozinheiro", pos: true, pts: 2, desc: "Cozinhar dá mais valor alimentar.", mods: { cook: 30, food: 0.35 } },
  { id: "explorador", name: "Explorador", pos: true, pts: 2, desc: "+12% velocidade, mapa revela mais depressa.", mods: { spd: 0.12, reveal: 0.3 } },
  { id: "ladrao", name: "Ladrão", pos: false, pts: -1, desc: "Vasculha mais depressa; roubar sobe reputação negativa.", mods: { loot: 0.35, steal: 1 } },
  { id: "veterano", name: "Sobrevivente Experiente", pos: true, pts: 4, desc: "Começa com kit completo e +15% em tudo.", mods: { all: 0.15, gear: 1 } },
  { id: "insomne", name: "Insónio", pos: false, pts: -2, desc: "Precisa de menos sono — mas estressa à noite.", mods: { sleep: -0.4, nightStress: 12 } },
  { id: "empatico", name: "Empático", pos: true, pts: 2, desc: "Relações crescem mais depressa.", mods: { affinity: 0.5 } },
];
export const TMAP: Record<string, Trait> = Object.fromEntries(TRAITS.map((t) => [t.id, t]));

export const STAT_LABEL: Record<string, string> = {
  str: "Força", con: "Resistência", spd: "Velocidade", agi: "Agilidade", acc: "Precisão",
  int: "Inteligência", med: "Capacidade Médica", mech: "Mecânica", stealth: "Furtividade",
  cha: "Carisma", lead: "Liderança",
};
export const SKILL_LABEL: Record<string, string> = {
  melee: "Corpo a Corpo", gun: "Armamento", stealth: "Furtividade", med: "Medicina",
  mech: "Mecânica", cook: "Cozinha", build: "Construção", lead: "Liderança",
};

export const FIRST = ["Rui", "Marta", "Tiago", "Inês", "Bruno", "Sofia", "Nuno", "Cláudia", "Vasco", "Helena", "Duarte", "Beatriz", "Gonçalo", "Mariana", "Alex", "Rita", "Paulo", "Joana", "Miguel", "Carolina", "Eduardo", "Sara", "Filipe", "Laura", "André", "Marta", "Hugo", "Diana"];
export const LAST = ["Faria", "Sequeira", "Machado", "Rocha", "Peixoto", "Matos", "Correia", "Baptista", "Tavares", "Pinheiro", "Neves", "Cardoso", "Fonseca", "Amaral", "Reis", "Cruz", "Moreira", "Pinto", "Barbosa", "Teixeira", "Vieira", "Lopes", "Gomes", "Sousa"];
export const SURNAMES_ALT = LAST;

export const BACKSTORIES = [
  "Trabalhava no turno da noite da fábrica quando tudo parou.",
  "Enfermeiro de urgência — viu o colapso em primeira linha.",
  "Vivia na estrada, conhece cada atalho da região.",
  "Perdeu a família no primeiro dia. Nunca mais falou disso.",
  "Professor de educação física, agora só quer manter o grupo de pé.",
  "Ex-militar de infantaria, reformado por lesão no joelho.",
  "Empresário local, acostumado a dar ordens — e a ouvi-las.",
  "Estudante de engenharia, conserta qualquer coisa com pouco.",
  "Agricultor, sabe cultivar mesmo com a terra envenenada.",
  "Empregada de balcão de supermercado, sabe onde está tudo.",
  "Motorista de autocarro, conduz melhor do que corre.",
  "Sapateiro com mãos de ouro e paciência de santo.",
  "Fugiu da cidade a pé com uma mochila e nada mais.",
  "Bombeiro voluntário; continua a salvar gente sem pedir nada.",
];

export const FACTIONS = [
  { id: "vilarejo", name: "Comunidade da Praça", desc: "Pacíficos, trocam alimentos por ferramentas.", color: "#5E6B45" },
  { id: "mercadores", name: "Mercadores da Estrada", desc: "Compram e vendem de tudo. Preços altos.", color: "#E8A33D" },
  { id: "militares", name: "Posto Militar 7", desc: "Disciplina, munição e ordens fechadas.", color: "#4a5b6b" },
  { id: "saqueadores", name: "Os Corvos", desc: "Roubam o que não conseguem produzir.", color: "#A83B2A" },
  { id: "ermitoes", name: "Eremitas da Floresta", desc: "Desconfiam de todos. Ajudam em silêncio.", color: "#6b6250" },
];

/* ------------------------------ EVENTOS / DISPATCH ------------------------ */
export const DISPATCHES: Dispatch[] = [
  {
    id: "d_wounded", stamp: "SOCORRO", title: "Sobrevivente ferido na estrada",
    body: "Um homem arrasta-se pela berma da nacional, perna em sangue. Dois shapes aproximam-se atrás dele. Tens segundos para decidir.",
    choices: [
      { label: "Socorrer à vista de todos", fx: { items: [["bandage", 2]], xp: 30, morale: 6, horde: 6, log: "Levaste o ferido para dentro. O grupo discute a decisão." } },
      { label: "Ajudar em silêncio (Furtividade 40)", req: { skill: "stealth", min: 40 }, fx: { items: [["bandage", 3], ["water", 1]], xp: 45, morale: 10, recruit: true, log: "Levaste-o pelas traseiras. Ele deve-te uma vida." } },
      { label: "Seguir viagem", fx: { stress: 8, morale: -8, fear: 6, log: "Ouviste os gritos durante muito tempo." } },
    ],
  },
  {
    id: "d_alarm", stamp: "ALARME", title: "Casa com alarme ativo",
    body: "Um luxo em ruínas bipe a cada dez segundos. Há uma padaria ao lado e uma farmácia em frente. O alarme também diz aos mortos onde estás.",
    choices: [
      { label: "Desligar o alarme (Mecânica 45)", req: { skill: "mech", min: 45 }, fx: { items: [["scrap", 4], ["battery_item", 2]], xp: 40, noise: 0, log: "Cortaste o fio certo. Silêncio." } },
      { label: "Entrar depressa e sair", fx: { items: [["snack", 3], ["water", 2]], xp: 15, horde: 8, noise: 60, log: "Saíste com o que pudeste — e com a cidade acordada." } },
      { label: "Ignorar", fx: { stress: 3, log: "Deixaste o alarme a tocar para os outros." } },
    ],
  },
  {
    id: "d_horde", stamp: "HORDA", title: "Coluna de mortos na estrada",
    body: "Do alto do viaduto vês uma mancha a arrastar-se na vossa direção. Não são muitos — ainda. Dá tempo para reforçar a porta ou para fugir.",
    choices: [
      { label: "Reforçar a entrada agora", fx: { items: [["plank", 4], ["nail", 8]], xp: 25, stress: 6, log: "Trancaste o melhor que pudeste." } },
      { label: "Sair por trás, a pé", fx: { fear: 12, stress: 10, food: -8, log: "Correste até aos trilhos. Ninguém dormiu essa noite." } },
      { label: "Atrair para a esquadra (Liderança 50)", req: { skill: "lead", min: 50 }, fx: { xp: 60, morale: 10, horde: 0, items: [["ammo9", 12]], log: "Guiaste a horda para longe como um rebanho." } },
    ],
  },
  {
    id: "d_bandits", stamp: "HOSTIL", title: "Grupo armado a pedir suprimentos",
    body: "Três indivíduos com espingardas bloqueiam a rotunda. Pedem comida e água — e olham para as vossas mochilas como se já fossem delas.",
    choices: [
      { label: "Trocar 6 de comida por munição", fx: { lose: [["beans", 3], ["water", 3]], items: [["ammo9", 20], ["ammo12", 6]], reputation: 5, log: "Negócio feito. Falaram bem de ti na estrada." } },
      { label: "Recusar com a mão no ferro (Força 55)", req: { stat: "str", min: 55 }, fx: { xp: 40, morale: 8, stress: 8, reputation: -5, log: "Recuaram. Mas anotaram a tua cara." } },
      { label: "Dar metade sem discutir", fx: { lose: [["snack", 4]], morale: -4, stress: 6, reputation: 8, log: "Perderam-se suprimentos, ganhou-se uma passagem livre." } },
    ],
  },
  {
    id: "d_radio_call", stamp: "RÁDIO", title: "Chamada de socorro em 88.4",
    body: "Uma voz tremida pede ajuda num acampamento junto à linha ferrovia. Há ruído de fundo — ou é vento, ou são passos.",
    choices: [
      { label: "Responder e ir (Perícia Médica 40)", req: { skill: "med", min: 40 }, fx: { xp: 55, items: [["medkit", 1], ["antibiotics", 1]], morale: 12, quest: "rescue", log: "Encontraste-os. Dois seguiram-te." } },
      { label: "Responder de longe, marcar no mapa", fx: { xp: 20, unlock: "camp", morale: 4, log: "Marcaste o acampamento no mapa." } },
      { label: "Silêncio no rádio", fx: { stress: 5, lonely: 10, log: "Desligaste a chamada. A estática ficou." } },
    ],
  },
  {
    id: "d_trade", stamp: "TROCA", title: "Mercador com carrinha aberta",
    body: "Um comerciante ambulante abre o capô da carrinha como quem abre um balcão: latas, pilhas, um frasco de antibióticos.",
    choices: [
      { label: "Trocar 2 de sucata por antibióticos", fx: { lose: [["scrap", 4]], items: [["antibiotics", 2]], reputation: 4, log: "Boa troca. Guardou-te o nome na lista." } },
      { label: "Roubar a carrinha (Furtividade 60)", req: { skill: "stealth", min: 60 }, fx: { items: [["repairkit", 1], ["gasoline", 2], ["ammo12", 8]], reputation: -20, stress: 12, log: "Fugiste com o carro. Os Corvos vão ouvir falar disto." } },
      { label: "Só conversar", fx: { stress: -6, morale: 5, log: "Falaste com um vivo. Já vale." } },
    ],
  },
  {
    id: "d_child", stamp: "DILEMA", title: "Criança isolada num telhado",
    body: "Uma miúda acenou-te do telhado de uma garagem. Os pais não estão à vista. Há um berço de mortos à volta do edifício.",
    choices: [
      { label: "Subir buscar (Agilidade 45)", req: { stat: "agi", min: 45 }, fx: { xp: 70, morale: 18, fear: 8, food: -6, horde: 10, log: "Levaste a miúda. O grupo mudou de atitude." } },
      { label: "Deixar comida à porta e sair", fx: { lose: [["mre", 1]], morale: 6, stress: 6, xp: 20, log: "Deixaste a ração. Não olhaste para trás." } },
      { label: "Avisar pelo rádio", fx: { xp: 30, morale: 10, unlock: "rooftop", log: "Deixaste a localização nos ar." } },
    ],
  },
  {
    id: "d_storm", stamp: "METEOROLOGIA", title: "Tempestade a chegar",
    body: "O céu virou cor de ferro. Vento forte, chuva torrencial em minutos — e a base tem três entradas por reforçar.",
    choices: [
      { label: "Reforçar tudo antes de chover", fx: { items: [["plank", 3]], xp: 30, stress: 8, energy: -15, log: "Trabalhaste até ao relógio bater." } },
      { label: "Guardar energia e aguentar", fx: { energy: 10, stress: 6, fear: 6, log: "Aguentaste a chuva agarrado ao teto." } },
      { label: "Recuar para a esquadra (Intel 40)", req: { stat: "int", min: 40 }, fx: { xp: 35, items: [["medkit", 1]], log: "Leste o céu e saíste a tempo." } },
    ],
  },
];

export const RADIO_LINES: { freq: string; from: string; text: string; quest?: string }[] = [
  { freq: "88.4", from: "Voz feminina", text: "…alguém que nos ouça. Somos oito no acampamento da linha férreta. Temos feridos, não temos penicilina." },
  { freq: "92.1", from: "Posto Militar 7", text: "Civilianos: mantenham-se a dez quilómetros do centro. Repito, o centro não é seguro." },
  { freq: "96.5", from: "Mercadores", text: "Mercadores da Estrada a comercializar em Serra Velha. Levem ferro, levem bateria, pagamos bem." },
  { freq: "101.3", from: "Estática", text: "…se alguém está a ouvir, a ponte sul está cortada. Não venham pela ponte. Não venham—" },
  { freq: "87.9", from: "Riso abafado", text: "Ainda há comida nos supermercados. Ainda há. Vêm buscar, vem sempre gente. (riso)" , },
  { freq: "99.7", from: "Comunidade da Praça", text: "Praça de Vale Escuro a funcionar. Trocamos horta por ferramenta. Familias bem-vindas." },
  { freq: "104.6", from: "Sinal intermitente", text: "…horda grande a descer pela nacional norte. Contaram-se centenas. Se ouvirem este sinal, fiquem em casa." },
  { freq: "90.2", from: "Sobrevivente isolado", text: "Sou o único que sobrou na escola. Se alguém vier, traga uma lanterna. Estou no cellar." },
];

export const DIFFICULTIES = [
  { id: "facil", name: "Fácil", zombie: 0.6, loot: 1.35, dmg: 0.7, needs: 0.75, event: 0.8, desc: "Para conhecer o mundo." },
  { id: "normal", name: "Normal", zombie: 1, loot: 1, dmg: 1, needs: 1, event: 1, desc: "O equilíbrio pretendido." },
  { id: "dificil", name: "Difícil", zombie: 1.45, loot: 0.8, dmg: 1.3, needs: 1.25, event: 1.2, desc: "Cada erro conta." },
  { id: "pesadelo", name: "Pesadelo", zombie: 2, loot: 0.62, dmg: 1.7, needs: 1.5, event: 1.5, desc: "Sem segunda hipótese." },
];
