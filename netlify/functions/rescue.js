const { getSession, ensureFresh, hevy, sessionCookie, json } = require('../lib');
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST only' });
  let session = getSession(event);
  if (!session) return json(401, { error: 'Connect Hevy first.' });
  let rescue;
  try { rescue = JSON.parse(event.body || '{}').rescue; } catch { return json(400, { error: 'Bad paperwork.' }); }
  const ex = (rescue && rescue.exercises || []).slice(0, 6)
    .filter(e => e && typeof e.exercise_template_id === 'string' && !e.exercise_template_id.startsWith('DEMO_'));
  if (!ex.length) return json(400, { error: 'Nothing rescuable in that request.' });
  try {
    const fresh = await ensureFresh(session); session = fresh.session;
    const body = { routine: {
      title: String(rescue.title || 'LAST SEEN \u2014 Rescue Mission').slice(0, 80),
      notes: String(rescue.notes || '').slice(0, 500),
      folder_id: null,
      exercises: ex.map(e => ({
        exercise_template_id: e.exercise_template_id,
        superset_id: null,
        rest_seconds: Math.min(300, Math.max(30, Number(e.rest_seconds) || 90)),
        notes: String(e.note || '').slice(0, 300),
        sets: Array.from({ length: Math.min(5, Math.max(1, Number(e.sets) || 2)) }, () => ({
          type: 'normal',
          weight_kg: e.kg == null ? null : Math.min(500, Math.max(0, Number(e.kg))),
          reps: e.reps == null ? null : Math.min(50, Math.max(1, Math.round(Number(e.reps)))) }))
      }))
    }};
    const created = await hevy(session, '/routines', { method: 'POST', body: JSON.stringify(body) });
    const headers = fresh.changed ? { 'Set-Cookie': sessionCookie(session) } : {};
    return json(200, { ok: true, routine: created && (created.routine || created) }, headers);
  } catch (e) {
    console.error(e.message, JSON.stringify(e.body || {}).slice(0, 300));
    return json(502, { error: 'Hevy refused the paperwork (' + (e.status || 'network') + '). Nothing was created.' });
  }
};
