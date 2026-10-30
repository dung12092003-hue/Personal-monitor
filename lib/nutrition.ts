import { z } from 'zod';

export const dietSource = 'https://chatgpt.com/share/6ae48d33-33e4-83ed-8fa5-5de4adfa6f43';
export const plannedMealSchema = z.object({
  id: z.string().min(1).max(100), time: z.string().max(60), name: z.string().trim().min(1).max(160),
  ingredients: z.string().max(5000), prep: z.string().max(3000),
});
export const nutritionSchema = z.object({
  plans: z.array(z.object({
    id: z.string().min(1).max(100), title: z.string().trim().min(1).max(160),
    note: z.string().max(5000), meals: z.array(plannedMealSchema).max(30),
  })).max(100),
  selected: z.string().max(100), notes: z.string().max(10000),
});
export type Nutrition = z.infer<typeof nutritionSchema>;
export const createNutrition = (): Nutrition => ({
  selected: 'friday-2026-10-30',
  notes: 'Imported from your shared meal-plan conversation (30 October 2026). The latest two-day plan takes priority for Friday and Saturday. The regular rotation comes from the earlier monthly plan. Amounts are editable; rice, oats, lentils and soy mince are measured dry. Planning a meal does not record it as eaten.',
  plans: [
    { id: 'friday-2026-10-30', title: 'Friday · 30 October 2026', note: 'At home · prepare Saturday’s packed lunch alongside today’s meals.', meals: [
      { id:'fri-breakfast',time:'07:30',name:'Banana & protein porridge',ingredients:'100 g oats\n30 g whey protein\n250 ml milk\n1 banana\n10 g honey',prep:'Prepare the porridge and add the banana and whey.' },
      { id:'fri-lunch',time:'12:00',name:'Ginger pork & rice',ingredients:'150 g pork loin\n120 g dry rice\n200 g frozen vegetables\n20 g spring onions\nGinger\n10 g cooking oil',prep:'Cook a double portion of the rice and pork for Saturday’s lunch.' },
      { id:'fri-snack',time:'15:30',name:'Banana & whey shake',ingredients:'30 g whey protein\n1 banana',prep:'' },
      { id:'fri-dinner',time:'18:30',name:'Tofu, eggs & potatoes',ingredients:'180 g tofu\n3 eggs\n250 g potatoes\n250 g frozen vegetables\n10 g cooking oil\nGinger, spring onions and spices',prep:'Cook the potatoes and prepare the tofu, eggs and vegetables.' },
      { id:'fri-evening',time:'21:00',name:'Evening oats',ingredients:'100 g oats\n1 banana\nWater',prep:'' },
    ] },
    { id:'saturday-2026-10-31',title:'Saturday · 31 October 2026',note:'Helsinki travel day · departure at 16:00. The source says to refrigerate prepared food promptly and use an insulated bag with ice packs for the packed lunch.',meals:[
      {id:'sat-breakfast',time:'08:00',name:'Banana & protein oats',ingredients:'100 g oats\n30 g whey protein\n1 banana\nWater',prep:''},
      {id:'sat-lunch',time:'12:00',name:'Packed pork & rice',ingredients:'150 g pork loin\n120 g dry rice\n200 g frozen vegetables\n10 g cooking oil\nGinger and spices',prep:'Use the portion prepared on Friday.'},
      {id:'sat-snack',time:'15:00',name:'Travel snack',ingredients:'2 boiled eggs\n1 banana\n1 apple',prep:'Boil the eggs ahead of departure.'},
      {id:'sat-dinner',time:'After arrival',name:'Dinner in Helsinki',ingredients:'Rice or potatoes\nFish, chicken, tofu or beans\nVegetables',prep:'Choose from the dinner options in your plan.'},
      {id:'sat-evening',time:'Evening · optional',name:'Whey with water',ingredients:'30 g whey protein\nWater',prep:'If needed, as described in the source plan.'},
    ]},
    {id:'regular-rotation',title:'Regular meal rotation',note:'Reusable recipes from the earlier monthly plan. These are recipe options, not four meals to eat in one day.',meals:[
      {id:'soy-bowl',time:'Lunch option',name:'Soy mince rice bowl',ingredients:'67 g dry soy mince\n130 g dry rice\nCarrots and frozen vegetables\nGinger, spring onions and rapeseed oil',prep:''},
      {id:'lentil-stew',time:'Dinner option',name:'Lentil & potato stew',ingredients:'50 g dry lentils\n150 g potatoes\nCabbage and carrots\nEgg\nGinger and spices',prep:''},
      {id:'pork-stir-fry',time:'Rotation option',name:'Pork stir-fry',ingredients:'100 g pork loin or pork mince\nRice\nFrozen vegetables\nGinger and spring onions',prep:'The source uses this in place of part of the usual soy mince or lentil portion.'},
      {id:'tofu-stir-fry',time:'Rotation option',name:'Tofu stir-fry',ingredients:'180 g tofu\nRice\nFrozen vegetables\nGinger and spring onions',prep:''},
    ]},
  ],
});
