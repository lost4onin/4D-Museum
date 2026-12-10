/**
 * The detector's example texts. They run through the real engine like any pasted text (the server keeps their result
 * in a cache), and their names describe the topic, never the expected answer.
 */
export type Demo = { id: string; label: string; text: string };

export const DEMOS: Demo[] = [
  {
    id: 'solaire',
    label: 'Article sur l’énergie solaire',
    text: 'Selon le rapport annuel de l’Agence internationale de l’énergie publié en octobre 2024, les capacités solaires installées dans le monde ont progressé d’environ 30 % en un an. L’agence précise que ces chiffres sont provisoires et seront révisés au printemps.',
  },
  {
    id: 'wifi',
    label: 'Message sur le Wi-Fi à l’école',
    text: 'URGENT : une étude prouve que le Wi-Fi des écoles fait baisser les notes de 40 % ! Les scientifiques sont tous d’accord, mais le gouvernement cache les résultats depuis 2019. Partagez avant que ce soit supprimé !!!',
  },
  {
    id: 'batterie',
    label: 'Annonce d’une batterie',
    text: 'Un ingénieur d’une grande entreprise affirme qu’une nouvelle batterie tiendra deux semaines sans recharge. Le prototype serait présenté l’an prochain, mais aucun test indépendant n’a encore été publié.',
  },
];

/** The example whose id is given and whose text is exactly the one sent, or null. */
export function findDemo(id: unknown, text: string): Demo | null {
  if (typeof id !== 'string') return null;
  const demo = DEMOS.find((d) => d.id === id);
  return demo && demo.text === text.trim() ? demo : null;
}
