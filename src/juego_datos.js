// Tablas del juego: tienda, cocinas, cartas, bebidas y salas propias. Datos, sin logica.
import { casa } from './interior.js';
import { salaFlash } from './flash.js';
import { salaEnjoy, salaKiss, salaCage } from './salas.js';

export const PROPIAS = { 'Enjoy Salou': salaEnjoy, 'Kiss Dance Club': salaKiss, 'La Cage': salaCage, 'Flash Back': salaFlash }; // salas hechas sobre su foto

export const TIENDA = [['patin', 'Patinete eléctrico', 60], ['vespa', 'Vespa', 250], ['moto', 'Moto', 600], ['hatch', 'Utilitario', 900], ['sedan', 'Berlina', 1400], ['suv', 'Todoterreno', 1800], ['van', 'Furgoneta', 1500], ['sport', 'Deportivo', 4000]];
export const COCINA = { mediterranea: 'Cocina mediterránea', bar: 'Bar', italiana: 'Cocina italiana', cafe: 'Cafetería', brasa: 'Carnes a la brasa', rapida: 'Comida rápida', dulce: 'Helados y pasteles', marisco: 'Marisco y pescado', asiatica: 'Cocina asiática', india: 'Cocina india', mexicana: 'Cocina mexicana' };
// plato, precio, salud, energia
export const CARTA = {
  mediterranea: [['Menú del día', 14, 70, 80], ['Paella', 18, 80, 90], ['Bravas y refresco', 8, 35, 45]],
  bar: [['Bocadillo y refresco', 7, 35, 45], ['Tapas variadas', 11, 45, 55], ['Café', 2, 0, 20]],
  italiana: [['Pizza margarita', 11, 60, 70], ['Lasaña', 13, 65, 75], ['Helado', 4, 10, 25]],
  cafe: [['Café con leche y cruasán', 4, 15, 40], ['Tostada con tomate y jamón', 6, 30, 45], ['Zumo de naranja', 3, 10, 25]],
  brasa: [['Entrecot', 22, 90, 85], ['Hamburguesa de la casa', 13, 70, 75], ['Ensalada', 8, 35, 30]],
  rapida: [['Menú hamburguesa', 9, 50, 65], ['Kebab', 7, 45, 60], ['Refresco grande', 3, 0, 25]],
  dulce: [['Helado de dos bolas', 4, 15, 30], ['Gofre con chocolate', 6, 20, 45], ['Granizado', 3, 5, 25]],
  marisco: [['Fideuà', 19, 80, 90], ['Fritura de pescado', 17, 75, 80], ['Mejillones', 10, 45, 40]],
  asiatica: [['Sushi variado', 16, 65, 65], ['Tallarines salteados', 10, 55, 70], ['Rollitos', 5, 20, 30]],
  india: [['Curry con arroz', 14, 70, 80], ['Pan naan y samosas', 8, 35, 50], ['Lassi', 4, 10, 25]],
  mexicana: [['Tacos', 11, 55, 65], ['Burrito', 12, 65, 75], ['Nachos', 8, 30, 40]],
};
export const BEBIDAS = [['Agua', 3, 0, 15], ['Refresco', 4, 0, 22], ['Bebida energética', 6, 0, 45], ['Cóctel sin alcohol', 8, 5, 30], ['Cerveza', 4, 0, 10, .13], ['Cóctel', 9, 0, 15, .22]];
