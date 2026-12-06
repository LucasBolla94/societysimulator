// ============================================================
// IDIOMAS REAIS (modo Cidade com "idiomas reais")
// Cada frase tem a mesma ordem da lista FRASES de idiomas.ts:
// o índice escolhido lá é usado aqui, assim a tradução bate.
// ============================================================

import type { Assunto } from './idiomas';

export type CodigoIdioma = 'pt' | 'en' | 'es' | 'fr';

export const NOME_IDIOMA_REAL: Record<CodigoIdioma, string> = { pt: 'Português', en: 'Inglês', es: 'Espanhol', fr: 'Francês' };

/** Frases (na mesma ordem das traduções em português de FRASES). */
export const FRASES_REAIS: Record<Exclude<CodigoIdioma, 'pt'>, Record<Assunto, string[]>> = {
  en: {
    cumprimento: ['Hello, friend!', 'Hi!'],
    comida: ['There is food over there.', "I'm hungry."],
    pedir: ['Can you give me some food?', 'Can you help me?'],
    agradecer: ['Thank you, friend.'],
    reclamar: ['{alvo} robbed me!', '{alvo} is a bad person.'],
    consolar: ["Don't be sad, friend.", "I'll help you."],
    desabafar: ["I'm sad…"],
    namorar: ['I like you.', 'You are special.'],
    ensinar: ["Look, I'll teach you!", "I'll show you how it's done."],
    curiosidade: ['Look at this! What is it?'],
    medo: ["Danger! Let's go!", "I'm scared."],
    briga: ["You're terrible!", 'Get out of here!'],
    alegria: ['What a good day!', "I'm happy!"],
    filho: ['My child is beautiful.'],
    leite: ['Want some milk?'],
    trabalho: ['Work was tough today.', 'My boss is annoying.', 'I got a raise!'],
    dinheiro: ["Money doesn't last until the end of the month.", 'Everything is so expensive!', 'I lost my job…'],
    cidade: ['This street is dangerous.', 'Did you see the fire?', 'The city is changing.'],
    politica: ["I'm voting for {alvo}.", 'Politicians are all the same.'],
    campanha: ['Vote for me!', 'Together we will change this city!'],
    protesto: ['Out with the mayor!', 'We want jobs!'],
  },
  es: {
    cumprimento: ['¡Hola, amigo!', '¡Hola!'],
    comida: ['Hay comida allí.', 'Tengo hambre.'],
    pedir: ['¿Me das comida?', '¿Me ayudas?'],
    agradecer: ['Gracias, amigo.'],
    reclamar: ['¡{alvo} me robó!', '{alvo} es malo.'],
    consolar: ['No estés triste, amigo.', 'Yo te ayudo.'],
    desabafar: ['Estoy triste…'],
    namorar: ['Me gustas.', 'Eres especial.'],
    ensinar: ['¡Mira, te enseño!', 'Te muestro cómo se hace.'],
    curiosidade: ['¡Mira esto! ¿Qué es?'],
    medo: ['¡Peligro! ¡Vámonos!', 'Tengo miedo.'],
    briga: ['¡Eres malo!', '¡Vete de aquí!'],
    alegria: ['¡Qué buen día!', '¡Estoy feliz!'],
    filho: ['Mi hijo es precioso.'],
    leite: ['¿Quieres leche?'],
    trabalho: ['Hoy el trabajo fue duro.', 'Mi jefe es pesado.', '¡Me subieron el sueldo!'],
    dinheiro: ['El dinero no alcanza hasta fin de mes.', '¡Todo está carísimo!', 'Perdí mi trabajo…'],
    cidade: ['Esta calle es peligrosa.', '¿Viste el incendio?', 'La ciudad está cambiando.'],
    politica: ['Voy a votar por {alvo}.', 'Los políticos son todos iguales.'],
    campanha: ['¡Vota por mí!', '¡Juntos vamos a cambiar esta ciudad!'],
    protesto: ['¡Fuera el alcalde!', '¡Queremos trabajo!'],
  },
  fr: {
    cumprimento: ['Salut, mon ami !', 'Salut !'],
    comida: ['Il y a à manger là-bas.', "J'ai faim."],
    pedir: ['Tu me donnes à manger ?', "Tu m'aides ?"],
    agradecer: ['Merci, mon ami.'],
    reclamar: ["{alvo} m'a volé !", '{alvo} est méchant.'],
    consolar: ['Ne sois pas triste, mon ami.', 'Je vais t’aider.'],
    desabafar: ['Je suis triste…'],
    namorar: ["Je t'aime bien.", 'Tu es spécial(e).'],
    ensinar: ['Regarde, je vais t’apprendre !', 'Je te montre comment faire.'],
    curiosidade: ["Regarde ça ! Qu'est-ce que c'est ?"],
    medo: ['Danger ! On part !', "J'ai peur."],
    briga: ['Tu es méchant !', "Va-t'en !"],
    alegria: ['Quelle belle journée !', 'Je suis content(e) !'],
    filho: ['Mon enfant est magnifique.'],
    leite: ['Tu veux du lait ?'],
    trabalho: ['Le travail était dur aujourd’hui.', 'Mon chef est pénible.', "J'ai été augmenté(e) !"],
    dinheiro: ["L'argent ne suffit pas jusqu'à la fin du mois.", 'Tout est trop cher !', "J'ai perdu mon travail…"],
    cidade: ['Cette rue est dangereuse.', "Tu as vu l'incendie ?", 'La ville change.'],
    politica: ['Je vais voter pour {alvo}.', 'Les politiciens sont tous pareils.'],
    campanha: ['Votez pour moi !', 'Ensemble, changeons cette ville !'],
    protesto: ['Le maire, dehors !', 'Nous voulons du travail !'],
  },
};

/** Nomes de ruas por idioma da cidade. */
export const NOMES_RUAS: Record<CodigoIdioma, { rua: string; avenida: string; nomes: string[] }> = {
  pt: {
    rua: 'Rua', avenida: 'Avenida',
    nomes: ['das Flores', 'das Palmeiras', 'dos Ipês', 'da Paz', 'do Comércio', 'Santa Luzia', 'das Acácias', 'dos Pioneiros', 'da Liberdade', 'Primavera',
      'do Sol', 'das Gaivotas', 'do Porto', 'da Esperança', 'Boa Vista', 'Bela Vista', 'dos Lírios', 'das Mangueiras', 'dos Coqueiros', 'Central', 'do Lago',
      'dos Pinheiros', 'das Orquídeas', 'do Mercado', 'da Alegria', 'dos Girassóis', 'do Farol', 'da Aurora', 'das Hortênsias', 'dos Jasmins', 'Atlântica', 'da Colina',
      'das Violetas', 'do Bosque', 'da Serra', 'dos Cravos', 'da Estação', 'Nova', 'das Magnólias', 'Brisa do Mar', 'do Horizonte', 'dos Ventos'],
  },
  en: {
    rua: 'Street', avenida: 'Avenue',
    nomes: ['Oak', 'Maple', 'Pine', 'Cedar', 'Elm', 'Willow', 'Birch', 'Lake', 'Hill', 'River', 'Park', 'Main', 'Church', 'Market', 'Station', 'Bridge', 'Harbor',
      'Sunset', 'Spring', 'Garden', 'Meadow', 'Forest', 'Ocean', 'King', 'Queen', 'Mill', 'Rose', 'Lily', 'Ivy', 'Highland', 'Valley', 'Bay', 'North', 'South', 'Liberty',
      'Union', 'Grove', 'Orchard', 'Chestnut', 'Ash', 'Hawthorn', 'Clover'],
  },
  es: {
    rua: 'Calle', avenida: 'Avenida',
    nomes: ['de las Flores', 'de los Olivos', 'del Sol', 'de la Paz', 'del Mercado', 'Mayor', 'de la Luna', 'del Mar', 'de los Pinos', 'del Río', 'de la Esperanza',
      'Real', 'de la Estación', 'del Puerto', 'Primavera', 'de los Naranjos', 'del Carmen', 'Nueva', 'de la Libertad', 'del Lago', 'de los Almendros', 'del Faro',
      'de la Alegría', 'de las Rosas', 'del Bosque', 'de la Sierra', 'de los Jazmines', 'del Molino', 'de la Plaza', 'del Prado', 'de la Fuente', 'del Viento',
      'de los Laureles', 'de la Colina', 'de las Palmas', 'del Horizonte', 'de la Aurora', 'de los Claveles', 'del Valle', 'de las Violetas', 'del Monte', 'Ancha'],
  },
  fr: {
    rua: 'Rue', avenida: 'Avenue',
    nomes: ['des Fleurs', 'des Lilas', 'du Soleil', 'de la Paix', 'du Marché', 'Principale', 'de la Gare', 'du Port', 'des Tilleuls', 'du Lac', 'de la Liberté',
      'des Roses', 'du Moulin', 'de la Fontaine', 'des Chênes', 'du Bois', 'de la Mer', 'des Pins', 'du Printemps', 'de l’Église', 'des Peupliers', 'du Phare',
      'de la Colline', 'des Écoles', 'du Pont', 'des Vignes', 'de l’Espoir', 'des Saules', 'du Château', 'des Jardins', 'des Iris', 'de la Forêt', 'du Vent',
      'des Érables', 'de l’Aurore', 'des Violettes', 'du Val', 'des Mimosas', 'Neuve', 'des Prés', 'du Levant', 'de la Rivière'],
  },
};
