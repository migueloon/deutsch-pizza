/**
 * What can be ordered. Menus differ between stores and change over time:
 * this file is the one place to edit them.
 *
 * `aliases` are other ways an option is said, typed or written by speech
 * recognition. The German name itself always counts too.
 */

export interface Option {
	id: string;
	/** As said in the shop. */
	de: string;
	/** For the order ticket. */
	en: string;
	aliases: string[];
	/** Colour in the sandwich drawing. */
	color: string;
}

export type Category = 'sub' | 'bread' | 'cheese' | 'veggie' | 'sauce' | 'drink' | 'side';

function option(id: string, de: string, en: string, color: string, aliases: string[] = []): Option {
	return { id, de, en, color, aliases };
}

export const MENU: Record<Category, Option[]> = {
	sub: [
		option('chicken-teriyaki', 'Chicken Teriyaki', 'Chicken Teriyaki', '#8a4b2a', ['teriyaki', 'hähnchen teriyaki']),
		option('chicken-fajita', 'Chicken Fajita', 'Chicken Fajita', '#b5651d', ['fajita', 'hähnchen fajita']),
		option('bmt', 'Italian B.M.T.', 'Italian B.M.T.', '#b03a48', ['italian bmt', 'bmt', 'b m t', 'italian b m t']),
		option('steak-cheese', 'Steak & Cheese', 'Steak & Cheese', '#6b3a2a', ['steak and cheese', 'steak und cheese', 'steak cheese', 'steak']),
		option('tuna', 'Tuna', 'Tuna', '#d9b8a0', ['thunfisch', 'tunfisch']),
		option('turkey', 'Turkey', 'Turkey', '#e3c9b0', ['truthahn', 'pute', 'putenbrust']),
		option('ham', 'Ham', 'Ham', '#e59aa6', ['schinken']),
		option('salami', 'Salami', 'Salami', '#a63232'),
		option('veggie-delite', 'Veggie Delite', 'Veggie Delite (no meat)', '#7fb069', ['veggie delight', 'veggie', 'vegetarisch']),
		option('veggie-patty', 'Veggie Patty', 'Veggie Patty', '#7a6a3a', ['patty', 'gemüse patty', 'gemüsepatty'])
	],
	bread: [
		option('italian', 'Italian', 'Italian (white)', '#e8c98a', ['weißbrot', 'weizenbrot', 'weizen', 'helles brot', 'helles', 'italien']),
		option('wholegrain', 'Vollkorn', 'Wholegrain', '#a9773f', ['vollkornbrot', 'vollkorn brot', 'dunkles brot', 'dunkles']),
		option('cheese-oregano', 'Cheese Oregano', 'Cheese Oregano', '#dba94f', ['käse oregano', 'oregano', 'cheese oregano brot']),
		option('honey-oat', 'Honey Oat', 'Honey Oat', '#c9955a', ['honig hafer', 'honey oat brot', 'hafer']),
		option('sesame', 'Sesam', 'Sesame', '#e3bd78', ['sesambrot', 'sesam brot', 'sesame'])
	],
	cheese: [
		option('cheddar', 'Cheddar', 'Cheddar', '#f2a93b', ['cheddarkäse', 'chedda']),
		option('sliced', 'Scheibenkäse', 'Sliced cheese', '#f5dc7a', ['scheiben käse', 'scheibe käse', 'normalen käse', 'normaler käse', 'käsescheiben']),
		option('cream', 'Frischkäse', 'Cream cheese', '#f7f1e3', ['frisch käse', 'streichkäse', 'cream cheese']),
		option('none', 'kein Käse', 'No cheese', 'transparent', ['ohne käse', 'keinen käse', 'kein käse', 'ohne', 'keinen', 'nichts'])
	],
	veggie: [
		option('lettuce', 'Salat', 'Lettuce', '#8fce5b', ['eisbergsalat', 'grüner salat']),
		option('tomato', 'Tomaten', 'Tomatoes', '#e24b3b', ['tomate']),
		option('cucumber', 'Gurken', 'Cucumber', '#5fae5a', ['gurke', 'salatgurke', 'salatgurken']),
		option('pepper', 'Paprika', 'Peppers', '#3f9b4b', ['grüne paprika', 'paprikas']),
		option('onion', 'Zwiebeln', 'Red onions', '#b565a7', ['zwiebel', 'rote zwiebeln', 'rote zwiebel']),
		option('olive', 'Oliven', 'Olives', '#3b3b3b', ['olive', 'schwarze oliven']),
		option('jalapeno', 'Jalapeños', 'Jalapeños', '#6f9e2f', ['jalapeno', 'jalapenos', 'halapenos', 'halapeno', 'chilis']),
		option('pickle', 'Gewürzgurken', 'Pickles', '#7c9a3c', ['gewürzgurke', 'essiggurken', 'essiggurke', 'saure gurken', 'pickles']),
		option('corn', 'Mais', 'Sweetcorn', '#f6d743'),
		option('spinach', 'Spinat', 'Spinach', '#2f7d3a', ['babyspinat'])
	],
	sauce: [
		option('honey-mustard', 'Honey Mustard', 'Honey Mustard', '#d8a31a', ['honig senf', 'honigsenf', 'honey mustard soße', 'honey']),
		option('chipotle', 'Chipotle Southwest', 'Chipotle Southwest', '#d9793b', ['chipotle', 'southwest', 'tschipotle']),
		option('bbq', 'BBQ', 'BBQ', '#5c2b1b', ['barbecue', 'barbeque', 'b b q']),
		option('sweet-onion', 'Sweet Onion', 'Sweet Onion', '#c98f5a', ['sweet onion soße', 'sweet']),
		option('caesar', 'Caesar', 'Caesar', '#efe6c8', ['cäsar', 'cesar', 'caesar soße']),
		option('mayo', 'Mayonnaise', 'Mayonnaise', '#f6f1dc', ['mayo', 'majo', 'majonäse']),
		option('ketchup', 'Ketchup', 'Ketchup', '#c81e1e', ['ketschup']),
		option('mustard', 'Senf', 'Mustard', '#e2c21c', ['mustard']),
		option('hot', 'Hot Sauce', 'Hot sauce', '#b11212', ['scharfe soße', 'scharf', 'scharfe', 'chili soße', 'chilisoße', 'hot']),
		option('aioli', 'Garlic Aioli', 'Garlic Aioli', '#ece5c0', ['aioli', 'knoblauch', 'knoblauchsoße', 'garlic'])
	],
	drink: [
		option('cola', 'Cola', 'Cola', '#3a1c12', ['coca cola', 'coke']),
		option('cola-zero', 'Cola Zero', 'Cola Zero', '#1a1a1a', ['zero', 'cola light', 'coke zero']),
		option('fanta', 'Fanta', 'Fanta', '#f28c1c'),
		option('sprite', 'Sprite', 'Sprite', '#bfe6a8'),
		option('water', 'Wasser', 'Water', '#bfe3f5', ['mineralwasser', 'stilles wasser', 'sprudel']),
		option('apple-spritzer', 'Apfelschorle', 'Apple spritzer', '#e2c56a', ['schorle', 'apfelsaftschorle', 'apfel schorle'])
	],
	side: [
		option('cookie', 'Cookie', 'Cookie', '#b9824a', ['keks', 'cookies']),
		option('chips', 'Chips', 'Crisps', '#f1c84b', ['chip'])
	]
};

export function findOption(category: Category, id: string | undefined): Option | undefined {
	return MENU[category].find((item) => item.id === id);
}

/** Price of a 15 cm sub, in cents. */
export const SUB_PRICES: Record<string, number> = {
	'chicken-teriyaki': 649,
	'chicken-fajita': 649,
	bmt: 599,
	'steak-cheese': 699,
	tuna: 599,
	turkey: 579,
	ham: 549,
	salami: 549,
	'veggie-delite': 479,
	'veggie-patty': 599
};
export const FOOTLONG_EXTRA = 350;
export const MEAL_EXTRA = 350;
export const DOUBLE_CHEESE_EXTRA = 80;
export const EXTRA_MEAT_EXTRA = 200;
