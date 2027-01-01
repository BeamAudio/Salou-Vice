# Análisis: qué falla, por qué y cómo se sabrá que está arreglado

## Estado tras la publicación siguiente al análisis
| Punto | Antes | Ahora |
|---|---|---|
| Rotondas de sentido único y antihorarias | 32 | 406 orientadas al cargar el mapa |
| Cruces fuera de ruta (ensayo de 3 min, 30 coches) | 52 de 125 | 0 de 866 |
| Paradas de bus arrimadas al bordillo | 20 % | 92 % |
| Ciclistas | ninguno | por carril bici y calzada; los coches los adelantan si hay hueco |
| Tapias sin cerrar en las zonas medidas | 30 de 56 | las que quedan abiertas siguen en la zona de al lado |
| Árboles de acera con alcorque | 0 | todos los que están sobre pavimento |
| Triángulos por copa | 10-34 tarjetas de hasta 3 m | 150-290 de 0,5-1 m, con hoja y corteza de su especie |
| Peor ráfaga de trabajo por fotograma (procesador a la mitad) | 94 ms | 50 ms |

Pendiente: fachadas con relieve y más variedad, materiales en mobiliario, mobiliario propio de cada pueblo, iglesia de
Sant Esteve (sin localizar con certeza), policía, y medir en una gráfica integrada real. Objetivo: 30 fps estables.

---

Medido sobre el mapa real con la versión publicada el 1-1-2027. "Zonas" = 4 cuadros de 256 m: centro de Salou,
Carles Buïgas, calles de casas y Cambrils.

## Tráfico
| Qué pasa | Medida | Causa | Hecho cuando |
|---|---|---|---|
| Rotondas en los dos sentidos | 32 de 399 calzadas circulares constaban como rotonda | el mapa llega sin marca de sentido único | todas de sentido único y antihorarias (a medias: 385 reconocidas por la IA) |
| No siguen ruta | 52 de 125 cruces con ruta (42 %) se salen de ella | el siguiente tramo se sortea; la ruta solo pesa más | menos del 3 % (a medias: 49 de 833, 6 %) |
| Carril al azar | una calle ancha = carril fijo por sorteo al nacer | no se mira el próximo giro | carril según el giro y cambio de carril con hueco |
| Decisiones pobres | no adelantan ni cambian de carril; rodean solo tras 4-5 s parados y sin nadie de frente en 30 m | no hay planificación, solo seguir al de delante | adelantan a bus, bici y coche averiado evaluando el hueco |

## Autobuses (1.215 paradas de línea, 322 postes)
| Qué pasa | Medida | Causa |
|---|---|---|
| Para en mitad de la calzada | 470 (39 %) a más de 0,6 m del bordillo | se aparta siempre 1,4 m, sea cual sea el ancho de la calle |
| Se sube a la acera | 505 (42 %) | lo mismo, en calles estrechas |
| Bien arrimado | 240 (20 %) | |
| No se le puede adelantar | 569 dejan menos de 2,2 m libres | no hay apartaderos |
| Pegado a un cruce | 484 (40 %) a menos de 15 m | la parada no se corrige |
| Parada al otro lado | 100 a la izquierda de la marcha; 109 a más de 15 m del recorrido | trazado y parada no casan |
| Recorrido fuera de la calzada | 7,3 % | el trazado se suaviza sin volver a la calle |
| No respeta semáforos, rotondas ni pasos | solo mira si tiene algo delante | no usa las reglas de los coches |

Hecho cuando: 95 % de las paradas a 0,1-0,5 m del bordillo, apartadero donde quepa, y el bus conduce con las reglas de los coches.

## Bicicletas
409 km de carril bici en el mapa y ningún ciclista: solo hay bicis aparcadas. Hecho cuando circulen por carril bici y calzada, y los coches las adelanten.

## Detalles de calle
| Qué pasa | Medida | Causa |
|---|---|---|
| Árboles sin alcorque | 542 de 1.104 árboles de las zonas están junto a la calzada; ninguno tiene | no existía |
| Tapias que no cierran | 30 de 56 (54 %) tienen un extremo suelto | cada trozo se decide por separado |
| Vallas peatonales inútiles | 150 tramos en las zonas, puestos por sorteo | no dependen del paso de peatones |

## Aspecto
| Qué pasa | Medida | Causa |
|---|---|---|
| Árboles de juguete | 192-432 triángulos (palmeras, unos 900) | modelos hechos a mano; los detallados tienen 2.000-7.700 |
| Mobiliario, coches y aceras especiales de color liso | sin textura: un color por vértice | no hay materiales |
| Fachadas planas | 36 dibujos para toda la comarca; terraza en relieve solo en el primer piso | se pidió así por rendimiento |

## Sin medir
Rendimiento en una gráfica real: todo lo anterior se ha comprobado en una máquina sin tarjeta gráfica.
