// Función de Vercel: consulta el FIX (SF43718) a Banxico sin exponer el token.
// El token se guarda en Vercel como variable de entorno BANXICO_TOKEN.
module.exports = async (req, res) => {
  const token = process.env.BANXICO_TOKEN;
  if (!token) {
    res.status(500).json({ error: 'Falta la variable BANXICO_TOKEN en Vercel' });
    return;
  }

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(
      'https://www.banxico.org.mx/SieAPIRest/service/v1/series/SF43718/datos/oportuno',
      { headers: { 'Bmx-Token': token, Accept: 'application/json' }, signal: ctrl.signal }
    );
    clearTimeout(t);
    if (!r.ok) throw new Error('Banxico respondió ' + r.status);

    const j = await r.json();
    const dato = j && j.bmx && j.bmx.series && j.bmx.series[0] && j.bmx.series[0].datos && j.bmx.series[0].datos[0];
    const rate = dato ? parseFloat(String(dato.dato).replace(/,/g, '')) : NaN;
    if (!(rate > 0)) throw new Error('Respuesta de Banxico sin dato válido');

    // "02/12/2026" -> "2026-12-02"
    const [d, m, y] = String(dato.fecha).split('/');
    const fecha = y && m && d ? `${y}-${m}-${d}` : null;

    // Se guarda 1 hora en la red de Vercel; el FIX solo cambia una vez al día.
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({ rate, fecha, source: 'Banxico FIX' });
  } catch (e) {
    res.status(502).json({ error: String(e && e.message ? e.message : e) });
  }
};
