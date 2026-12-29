// Fotos de los aspectos para la tienda: ANCHO=1000 ALTO=520 PIXELES=1.6; se recorta 512x288 desde (864, 419) y se guarda en www/modelos/tienda
export default async (E) => {
  const { V, Co, G } = E, C = await E.imp('cuenta.js'), co = Co.coop; co.myId = 'yo'; co.nombre = 'Ana'; co.jugadores.clear();
  const leo = E.ficha('b', 'Leo', 0, 5); co.jugadores.set('b', leo); co.enPartida = true; co.modoPartida = 'todos';
  V.empezar({ modo: 'todos', vidas: 3, salidas: { yo: [0, -5], b: [0, 5] }, colores: { yo: 2, b: 3 }, tiempo: 300 });
  G.cur = 2; G.cambioK = 1; let i = 0;
  for (const id of [null, 'aspecto_oxido', 'aspecto_camuflaje', 'aspecto_oro']) { if (id) { C.otorgar(id, { fuente: 'simulado' }); C.ponerAspecto(id); } for (let k = 0; k < 6; k++) { E.pon(leo, 0.8, -1.5); E.mira(leo, 1.25, 1, 0.1); await E.cuadro(k == 5); } }
};
