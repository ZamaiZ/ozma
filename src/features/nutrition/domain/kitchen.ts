/** O preparo, as compras e as dicas do "Cardápio de base". */

const raw = (name: string, amount: string, photo: string) => ({ name, amount, photo })
const buy = (name: string, amount: string) => ({ name, amount })

export const PREP_NOTE = 'Pesos crus, para uma pessoa. O que foi cozido dura até 4 dias na geladeira.'

export const PREP = [
  {
    when: 'Domingo',
    covers: 'Para segunda, terça e quarta',
    items: [raw('Músculo', '500 g', 'carne-desfiada'), raw('Peito de frango', '700 g', 'frango-desfiado'), raw('Patinho moído', '150 g', 'carne-moida'), raw('Feijão', '250 g', 'feijao')],
  },
  {
    when: 'Quarta à noite',
    covers: 'Para quinta a domingo',
    items: [raw('Músculo', '200 g', 'carne-desfiada'), raw('Peito de frango', '700 g', 'frango-desfiado'), raw('Patinho moído', '450 g', 'carne-moida'), raw('Feijão', '350 g', 'feijao')],
  },
]

export const STEPS = [
  { title: 'Pressão', text: 'Frango, músculo e feijão.' },
  { title: 'Desfiar e refogar', text: 'Desfie e refogue o patinho.' },
  { title: 'Porcionar', text: 'Potes de 100 a 110 g.' },
  { title: 'Geladeira', text: 'Na hora, é só montar o prato.' },
]

export const SHOPPING_NOTE = 'O item que mais pesa no bolso é a carne: cerca de 2,7 kg crus. Se apertar, troque parte por ovo.'

export const SHOPPING = [
  { title: 'Açougue e ovos', items: [buy('Peito de frango', '1,4 kg'), buy('Músculo', '700 g'), buy('Patinho moído', '600 g'), buy('Ovos', '12 un.'), buy('Atum em lata', '2 latas')] },
  { title: 'Mercearia e padaria', items: [buy('Pão francês', '5 un.'), buy('Arroz cru', '250 g'), buy('Feijão cru', '600 g'), buy('Macarrão', '120 g'), buy('Flocão e goma', '100 g de cada')] },
  { title: 'Feira', items: [buy('Folhas e legumes', '2,8 kg'), buy('Batata', '1,1 kg'), buy('Banana', '6 un.'), buy('Mamão', '1 grande'), buy('Limão, alho e cheiro-verde', 'a gosto')] },
  { title: 'Complementos', items: [buy('Iogurte proteico e natural', '1,3 kg e 2 potes'), buy('Aveia', '90 g'), buy('Linhaça moída', '50 g'), buy('Requeijão', '60 g'), buy('Azeite', '150 ml')] },
]

export const TIPS = [
  { title: 'Molho de iogurte', text: '170 g de iogurte natural desnatado, suco de meio limão, alho amassado, sal e cheiro-verde. O pote tem 70 kcal e dá para 3 saladas.' },
  { title: 'Lentilha no lugar do feijão', text: 'Os 100 g de feijão seguram a fibra do dia: sem ele, ela cai pela metade. Não gosta? Use lentilha.' },
  { title: 'Pese na primeira semana', text: 'Pese a comida. Depois o olho aprende as porções.' },
  { title: 'Está inchado?', text: 'Repolho, cebola e alho costumam dar gases. Fique uma semana sem e compare.' },
  {
    title: 'Antes de levar ao pé da letra',
    text: 'Os números são estimativas, não prescrição. Alteração no rim ou no fígado muda a conta. Inchaço forte ou olho amarelado pede médico no mesmo dia; falta de ar ou dor no peito, SAMU 192. Os valores variam com a marca: confira o rótulo do iogurte.',
  },
]
