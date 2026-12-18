const { getSession, ensureFresh, listAll, sessionCookie, json } = require('../lib');
exports.handler = async (event) => {
  let session = getSession(event);
  if (!session) return json(401, { error: 'not_connected' });
  try {
    const fresh = await ensureFresh(session); session = fresh.session;
    // Up to 200 workouts (about a year for most lifters) + the exercise catalogue.
    // Only templates actually used are sent to the browser.
    const [workouts, templates] = await Promise.all([
      listAll(session, '/workouts', 'workouts', 10, 20),
      listAll(session, '/exercise_templates', 'exercise_templates', 100, 10).catch(() => [])
    ]);
    const used = new Set();
    for (const w of workouts) for (const e of w.exercises || []) used.add(String(e.exercise_template_id));
    const slim = templates.filter(t => used.has(String(t.id))).map(t => ({
      id: t.id, title: t.title,
      primary_muscle_group: t.primary_muscle_group || t.muscle_group,
      secondary_muscle_groups: t.secondary_muscle_groups || t.other_muscles || [] }));
    const headers = fresh.changed ? { 'Set-Cookie': sessionCookie(session) } : {};
    return json(200, { user: { username: session.username, profile_pic: session.profile_pic },
                       workouts, templates: slim }, headers);
  } catch (e) {
    console.error(e.message);
    return json(e.status === 401 ? 401 : 502, { error: 'hevy_unavailable' });
  }
};
