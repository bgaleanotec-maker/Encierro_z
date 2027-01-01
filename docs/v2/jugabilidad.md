# Jugabilidad: qué se cambió y por qué

Revisión de partidas completas de Guerra y Zombis como alguien que llega por primera vez, con partidas simuladas
(`tools/guerra/duelos-maquina.mjs`, `tools/destruccion/oleadas-solo.mjs`). Nada de esto se ha medido en un celular real.

## Guerra

**No había contra quién jugar.** Quien entraba sin un amigo al lado solo podía grabar un reto. Ahora «Contra la máquina»
(`www/js/modos/maquina.js`) abre un duelo de una, sin internet: seis rivales, cada uno con una maña, y tres vueltas cada vez más duras.
CoD Mobile llena las primeras partidas con rivales fáciles por lo mismo. Aquí se dice siempre que es la máquina.

- Usa el duelo de siempre (`versus.js`): las mismas armas, daños, 3 vidas y reglas. La máquina solo hace de otro celular.
- Cuenta la mitad para el rango. No da premios de invitar amigos.
- Perder no quita nada; cada derrota seguida afloja un poco al mismo rival (`AFLOJA`, hasta 3 veces).
- El avance se guarda en el celular (`sv.maquina.v1`). Es gratis, como el duelo de dos. La primera vez es el botón principal.

Ganan los jugadores simulados, primera vuelta, alguien nuevo: Tiza 100 %, Cobre 92, Grillo 75, Muralla 83, Aguja 58, Norte 8.

**Al apuntar, el arma tapaba al rival** del cuello para abajo a 12 m, y entero a 20 m. Ahora baja un poco (`BAJO_MIRA`, `game.js`), el aro
no le cae encima y la mira se pone roja cuando el tiro le va a dar.

**El lugar borraba al rival.** Con letreros o carros delante, a 20 m desaparecía en el 23 % (Apagón), 44 % (Cuarentena) y 83 % (Hospital)
de las direcciones, pero las balas pasaban igual, y cada celular tiene el lugar girado distinto. En Guerra el rival ya se ve siempre, un poco
más claro donde hay algo delante (`capaAvatar.seVen`). En Zombis los zombis siguen pasando por detrás de las cosas.

## Zombis en solitario

**No pasaba nada al comienzo.** Salían de a uno, a 18-28 m: dos tercios de las primeras siete oleadas sin nada a menos de 17 m.
`www/js/ritmo.js` los saca en grupos con respiro entre uno y otro, según la tensión de quien juega. Sigue la idea del Director de
Left 4 Dead: subir, sostener el pico unos segundos y soltar. El total de cada oleada no cambió.

| Sin nada cerca, por oleada | Antes | Ahora |
| --- | --- | --- |
| Jugador medio, oleadas 1 a 7 | cerca de dos tercios | 4 a 7 s |
| Dónde se acaba (nuevo / medio / bueno) | 7-10 / 12-14 / 14-17 | 7-12 / 11-15 / 15-19 |

**Todas las partidas eran la misma.** Entre oleada y oleada se escoge una mejora de tres (`www/js/mejoras.js`). Dura esa partida, no se
vende, no se guarda y no pasa a Guerra. Si no se escoge, a los 9 s toma la primera. Se apaga en Ajustes o con `mejoras: false` en `settings.js`.

Las salas con amigos, Zonas y el Polígono siguen igual.

## De dónde sale

- M. Booth, *The AI Systems of Left 4 Dead*, Valve, 2009: https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf
- Game Developer, experiencia de uso en disparos para celular: los blancos pequeños y lejanos son lo más difícil; no taparlos.
- Call of Duty Mobile: primeras partidas con rivales de la máquina.
